// src/utils/llmClient.ts
//
// Centralized, rate-limit-proof LLM gateway shared across all backend routes.
// Features:
//  - Key deduplication & per-key cooldown circuit breakers
//  - Gemini fast-JSON path (adequate timeout, zero duplicate key retries)
//  - Global serialized Groq queue across the entire Node process
//  - Proactive 60s TPM & RPM header/window tracker (waits or rotates BEFORE 429)
//  - Automatic Groq model & key rotation (independent per-model rate buckets)
//  - Strict max_tokens cap so TPM reservations never exceed free-tier limits
//  - Robust stack-based JSON extraction & repair

import axios from 'axios';

export interface LLMCallOptions {
  /** Maximum output tokens reserved against Groq TPM budget (capped at 1024) */
  maxTokens?: number;
  /** Sampling temperature */
  temperature?: number;
  /** Optional custom system instruction */
  systemPrompt?: string;
  /** Prefer JSON array or object */
  expectArray?: boolean;
  /** Max proactive wait inside Groq queue before rotating/falling back (ms) */
  maxQueueWaitMs?: number;
}

export interface LLMCallResult<T = any> {
  data: T | null;
  provider: 'gemini' | 'groq' | 'ollama' | 'none';
  model?: string;
}

interface GroqBucketState {
  remainingTokens: number | null;
  limitTokens: number;
  resetTokensAt: number;
  remainingRequests: number | null;
  resetRequestsAt: number;
  cooldownUntil: number;
  usageWindow: Array<{ ts: number; tokens: number }>;
}

const DEFAULT_GROQ_CONSERVATIVE_TPM = 5500;
const MIN_GROQ_GAP_MS = 2200;
const MAX_ALLOWED_OUTPUT_TOKENS = 1024;
const GEMINI_TIMEOUT_MS = 15000;
const GROQ_TIMEOUT_MS = 15000;

let globalGroqQueue: Promise<any> = Promise.resolve();
let lastGroqRequestAt = 0;

const geminiCooldowns = new Map<string, number>();
const groqBuckets = new Map<string, GroqBucketState>();

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function uniqueNonEmpty(values: Array<string | undefined>): string[] {
  const seen = new Set<string>();
  for (const val of values) {
    const trimmed = typeof val === 'string' ? val.trim() : '';
    if (trimmed) seen.add(trimmed);
  }
  return Array.from(seen);
}

/** Parse Groq duration headers like "1m2.5s", "12.3s", "500ms", or numeric seconds */
function parseRateLimitDurationMs(raw: unknown): number {
  if (raw === undefined || raw === null) return 0;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(0, Math.round(raw * 1000));
  }
  const str = String(raw).trim().toLowerCase();
  if (!str) return 0;
  if (/^\d+(\.\d+)?$/.test(str)) {
    return Math.max(0, Math.round(Number(str) * 1000));
  }

  let totalMs = 0;
  const hourMatch = str.match(/(\d+(?:\.\d+)?)h/);
  const minMatch = str.match(/(\d+(?:\.\d+)?)m(?!s)/);
  const secMatch = str.match(/(\d+(?:\.\d+)?)s/);
  const msMatch = str.match(/(\d+(?:\.\d+)?)ms/);

  if (hourMatch) totalMs += Number(hourMatch[1]) * 3600_000;
  if (minMatch) totalMs += Number(minMatch[1]) * 60_000;
  if (secMatch) totalMs += Number(secMatch[1]) * 1000;
  if (msMatch) totalMs += Number(msMatch[1]);

  return Math.max(0, Math.round(totalMs));
}

function getGroqBucket(key: string, model: string): GroqBucketState {
  const id = `${key.slice(-8)}::${model}`;
  let state = groqBuckets.get(id);
  if (!state) {
    state = {
      remainingTokens: null,
      limitTokens: DEFAULT_GROQ_CONSERVATIVE_TPM,
      resetTokensAt: 0,
      remainingRequests: null,
      resetRequestsAt: 0,
      cooldownUntil: 0,
      usageWindow: [],
    };
    groqBuckets.set(id, state);
  }
  return state;
}

function pruneUsageWindow(bucket: GroqBucketState, now: number): number {
  const cutoff = now - 62_000;
  bucket.usageWindow = bucket.usageWindow.filter((u) => u.ts > cutoff);
  return bucket.usageWindow.reduce((sum, u) => sum + u.tokens, 0);
}

function updateBucketFromHeaders(
  bucket: GroqBucketState,
  headers: Record<string, any> | undefined,
  now: number
): void {
  if (!headers) return;
  const limitTok = Number(headers['x-ratelimit-limit-tokens']);
  if (Number.isFinite(limitTok) && limitTok > 0) {
    bucket.limitTokens = limitTok;
  }

  const remTok = Number(headers['x-ratelimit-remaining-tokens']);
  if (Number.isFinite(remTok)) {
    bucket.remainingTokens = remTok;
  }

  const remReq = Number(headers['x-ratelimit-remaining-requests']);
  if (Number.isFinite(remReq)) {
    bucket.remainingRequests = remReq;
  }

  const resetTokMs = parseRateLimitDurationMs(headers['x-ratelimit-reset-tokens']);
  if (resetTokMs > 0) {
    bucket.resetTokensAt = now + resetTokMs + 300;
  }

  const resetReqMs = parseRateLimitDurationMs(headers['x-ratelimit-reset-requests']);
  if (resetReqMs > 0) {
    bucket.resetRequestsAt = now + resetReqMs + 300;
  }
}

/** Robust stack-based JSON extractor for LLM text outputs */
export function extractJSON(raw: string): string {
  const text = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<think>[\s\S]*/gi, '')
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();

  const candidates: string[] = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '{' || ch === '[') {
      const start = i;
      const stack: string[] = [];
      let inStr = false;
      let esc = false;
      let closed = false;

      for (let j = i; j < text.length; j++) {
        const c = text[j];
        if (esc) {
          esc = false;
          continue;
        }
        if (c === '\\' && inStr) {
          esc = true;
          continue;
        }
        if (c === '"') {
          inStr = !inStr;
          continue;
        }
        if (inStr) continue;

        if (c === '{' || c === '[') {
          stack.push(c);
        } else if (c === '}' || c === ']') {
          const top = stack[stack.length - 1];
          if ((c === '}' && top === '{') || (c === ']' && top === '[')) {
            stack.pop();
            if (stack.length === 0) {
              candidates.push(text.slice(start, j + 1));
              i = j;
              closed = true;
              break;
            }
          }
        }
      }
      if (!closed) break;
    }
    i++;
  }

  let best = '';
  if (candidates.length > 0) {
    best = candidates[candidates.length - 1];
  } else {
    const m = text.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
    best = m ? m[1] : text;
  }

  return best
    .replace(/\[\s*\.{2,}\s*\]/g, '[]')
    .replace(/\{\s*\.{2,}\s*\}/g, '{}')
    .replace(/:\s*\.{2,}/gm, ': null')
    .replace(/,\s*\.{2,}\s*(?=[,\]\}])/g, '')
    .replace(/\.{2,}/g, '')
    .replace(/\u2026/g, '')
    .replace(/,\s*([}\]])/g, '$1')
    .replace(/,\s*,/g, ',');
}

export function repairJSON(jsonStr: string): string {
  let str = jsonStr.trim().replace(/,\s*$/, '');
  const stack: string[] = [];
  let inStr = false;
  let esc = false;

  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    if (esc) {
      esc = false;
      continue;
    }
    if (c === '\\' && inStr) {
      esc = true;
      continue;
    }
    if (c === '"') {
      inStr = !inStr;
      continue;
    }
    if (inStr) continue;

    if (c === '{' || c === '[') {
      stack.push(c);
    } else if (c === '}' || c === ']') {
      const top = stack[stack.length - 1];
      if ((c === '}' && top === '{') || (c === ']' && top === '[')) {
        stack.pop();
      }
    }
  }

  if (inStr) str += '"';
  str = str.replace(/,\s*$/, '');

  while (stack.length > 0) {
    const top = stack.pop();
    if (top === '{') str += '}';
    else if (top === '[') str += ']';
  }

  return str;
}

export function safeParseLLMJSON<T = any>(rawText: string): T | null {
  if (!rawText) return null;
  const extracted = extractJSON(rawText);
  try {
    return JSON.parse(extracted) as T;
  } catch {
    try {
      return JSON.parse(repairJSON(extracted)) as T;
    } catch {
      return null;
    }
  }
}

async function tryGemini(prompt: string, opts: Required<LLMCallOptions>): Promise<LLMCallResult | null> {
  const keys = uniqueNonEmpty([
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_SECONDARY,
  ]);
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  for (const key of keys) {
    const now = Date.now();
    const cooldownUntil = geminiCooldowns.get(key) || 0;
    if (cooldownUntil > now) continue;

    const fullText = `${opts.systemPrompt}\n\n${prompt}\n\nRespond with ONLY valid raw JSON. No markdown, no backticks.`;
    const payloadWithThinkingOff = {
      contents: [{ parts: [{ text: fullText }] }],
      generationConfig: {
        temperature: opts.temperature,
        maxOutputTokens: Math.max(opts.maxTokens, 1024),
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingBudget: 0 },
      },
    };

    try {
      const response = await axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
        payloadWithThinkingOff,
        { headers: { 'Content-Type': 'application/json' }, timeout: GEMINI_TIMEOUT_MS }
      );
      const rawText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
      const parsed = rawText ? safeParseLLMJSON(rawText) : null;
      if (parsed) {
        return { data: parsed, provider: 'gemini', model };
      }
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 400) {
        // Retry once without thinkingConfig in case model variant rejects it
        try {
          const fallbackRes = await axios.post(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
            {
              contents: [{ parts: [{ text: fullText }] }],
              generationConfig: {
                temperature: opts.temperature,
                responseMimeType: 'application/json',
              },
            },
            { headers: { 'Content-Type': 'application/json' }, timeout: GEMINI_TIMEOUT_MS }
          );
          const rawText = fallbackRes.data?.candidates?.[0]?.content?.parts?.[0]?.text;
          const parsed = rawText ? safeParseLLMJSON(rawText) : null;
          if (parsed) {
            return { data: parsed, provider: 'gemini', model };
          }
        } catch {
          // Move to next key/provider
        }
      } else if (status === 429 || status === 402 || status === 403) {
        const retryAfterMs = parseRateLimitDurationMs(err?.response?.headers?.['retry-after']) || 5 * 60_000;
        geminiCooldowns.set(key, Date.now() + Math.max(retryAfterMs, 60_000));
      }
    }
  }

  return null;
}

function enqueueGroqTask<T>(task: () => Promise<T>): Promise<T> {
  const next = globalGroqQueue.then(task, task);
  globalGroqQueue = next.catch(() => undefined);
  return next;
}

async function tryGroq(prompt: string, opts: Required<LLMCallOptions>): Promise<LLMCallResult | null> {
  const keys = uniqueNonEmpty([
    process.env.GROQ_API_KEY,
    process.env.GROQ_API_KEY_SECONDARY,
  ]);
  if (keys.length === 0) return null;

  // Ordered model list: each model has its own independent RPM/TPM rate bucket on Groq.
  const models = uniqueNonEmpty([
    process.env.GROQ_MODEL,
    'qwen/qwen3.8-27b',
    'openai/gpt-oss-120b',
    'openai/gpt-oss-20b',
  ]);

  const maxTokens = Math.min(Math.max(200, opts.maxTokens), MAX_ALLOWED_OUTPUT_TOKENS);
  const compactPrompt = prompt.length > 6000 ? `${prompt.slice(0, 6000)}\n}` : prompt;
  const estInputTokens = Math.ceil((opts.systemPrompt.length + compactPrompt.length) / 3.2);
  const neededTokens = estInputTokens + maxTokens;

  return enqueueGroqTask(async (): Promise<LLMCallResult | null> => {
    for (const key of keys) {
      for (const model of models) {
        const now = Date.now();
        const bucket = getGroqBucket(key, model);
        if (bucket.cooldownUntil > now) {
          continue;
        }

        // Proactive TPM / RPM check BEFORE firing so we don't trigger 429
        const spentLastMin = pruneUsageWindow(bucket, now);
        const safeTpmCap = Math.floor(bucket.limitTokens * 0.88);
        let waitUntil = 0;

        if (bucket.remainingRequests !== null && bucket.remainingRequests <= 0 && bucket.resetRequestsAt > now) {
          waitUntil = Math.max(waitUntil, bucket.resetRequestsAt);
        }

        const headerInsufficient =
          bucket.remainingTokens !== null &&
          bucket.remainingTokens < neededTokens &&
          bucket.resetTokensAt > now;
        const localWindowFull =
          spentLastMin > 0 && spentLastMin + neededTokens > safeTpmCap;

        if (headerInsufficient) {
          waitUntil = Math.max(waitUntil, bucket.resetTokensAt);
        } else if (localWindowFull) {
          const oldestTs = bucket.usageWindow[0]?.ts || now;
          waitUntil = Math.max(waitUntil, oldestTs + 62_000);
        }

        const proactiveWaitMs = waitUntil > now ? waitUntil - now : 0;
        if (proactiveWaitMs > 0) {
          if (proactiveWaitMs <= opts.maxQueueWaitMs) {
            await delay(proactiveWaitMs);
          } else {
            // Skip this bucket cleanly instead of triggering a 429
            continue;
          }
        }

        // Enforce minimum gap between any two Groq HTTP requests
        const sinceLast = Date.now() - lastGroqRequestAt;
        if (sinceLast < MIN_GROQ_GAP_MS) {
          await delay(MIN_GROQ_GAP_MS - sinceLast);
        }

        const body: Record<string, any> = {
          model,
          messages: [
            { role: 'system', content: opts.systemPrompt },
            { role: 'user', content: compactPrompt },
          ],
          temperature: opts.temperature,
          max_tokens: maxTokens,
        };

        if (model.includes('qwen')) {
          body.reasoning_effort = 'none';
          body.reasoning_format = 'hidden';
        } else if (model.includes('gpt-oss')) {
          body.reasoning_effort = 'low';
          if (!opts.expectArray) {
            body.response_format = { type: 'json_object' };
          }
        } else if (!opts.expectArray) {
          body.response_format = { type: 'json_object' };
        }

        try {
          lastGroqRequestAt = Date.now();
          const response = await axios.post(
            'https://api.groq.com/openai/v1/chat/completions',
            body,
            {
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${key}`,
              },
              timeout: GROQ_TIMEOUT_MS,
            }
          );

          const respNow = Date.now();
          updateBucketFromHeaders(bucket, response.headers, respNow);
          const actualTotalTokens = Number(response.data?.usage?.total_tokens) || neededTokens;
          bucket.usageWindow.push({ ts: respNow, tokens: actualTotalTokens });

          const content = response.data?.choices?.[0]?.message?.content;
          const parsed = content ? safeParseLLMJSON(content) : null;
          if (parsed) {
            return { data: parsed, provider: 'groq', model };
          }
        } catch (err: any) {
          const errNow = Date.now();
          const status = err?.response?.status;
          updateBucketFromHeaders(bucket, err?.response?.headers, errNow);

          if (status === 429) {
            const retryMs = parseRateLimitDurationMs(err?.response?.headers?.['retry-after']);
            const headerResetMs = Math.max(
              bucket.resetTokensAt - errNow,
              bucket.resetRequestsAt - errNow
            );
            const cooldownMs = Math.max(retryMs, headerResetMs, 60_000);
            bucket.cooldownUntil = errNow + cooldownMs;
            // Rotate immediately to next model/key without error log spam
            continue;
          }

          if (status === 400 || status === 404 || status === 422) {
            // Model unavailable or incompatible parameter — cool down this model for 15 min
            bucket.cooldownUntil = errNow + 15 * 60_000;
            continue;
          }

          if (status === 401 || status === 403) {
            // Invalid/restricted key — cool down all models on this key
            bucket.cooldownUntil = errNow + 30 * 60_000;
            break;
          }

          // Network/timeout — brief 15s cooldown and rotate
          bucket.cooldownUntil = errNow + 15_000;
        }
      }
    }

    return null;
  });
}

async function tryOllama(prompt: string, opts: Required<LLMCallOptions>): Promise<LLMCallResult | null> {
  const ollamaBaseUrl = process.env.OLLAMA_BASE_URL?.trim();
  if (!ollamaBaseUrl) return null;

  const model = process.env.OLLAMA_MODEL || 'qwen2.5';
  const apiKey = process.env.OLLAMA_API_KEY?.trim();

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

    const response = await axios.post(
      `${ollamaBaseUrl.replace(/\/$/, '')}/v1/chat/completions`,
      {
        model,
        messages: [
          { role: 'system', content: opts.systemPrompt },
          { role: 'user', content: prompt },
        ],
        ...(opts.expectArray ? {} : { response_format: { type: 'json_object' } }),
        temperature: opts.temperature,
      },
      { headers, timeout: 12_000 }
    );

    const content = response.data?.choices?.[0]?.message?.content;
    const parsed = content ? safeParseLLMJSON(content) : null;
    if (parsed) {
      return { data: parsed, provider: 'ollama', model };
    }
  } catch {
    // Non-fatal fallback
  }

  return null;
}

/**
 * Query the unified LLM chain (rate-budgeted Groq primary -> Gemini fallback -> Ollama).
 * Prioritizing Groq avoids hitting exhausted Gemini keys on every uncached request.
 * Returns `{ data: null, provider: 'none' }` when all providers are unavailable or cooling down,
 * so routes can rely on real quantitative calculations or stale verified cache rather than fake mocks.
 */
export async function callUnifiedLLM<T = any>(
  prompt: string,
  options: LLMCallOptions = {}
): Promise<LLMCallResult<T>> {
  const opts: Required<LLMCallOptions> = {
    maxTokens: options.maxTokens ?? 750,
    temperature: options.temperature ?? 0.25,
    systemPrompt:
      options.systemPrompt ??
      'You are a quantitative financial AI assistant. Output ONLY valid raw JSON with no markdown, no backticks, and no extra text.',
    expectArray: options.expectArray ?? false,
    maxQueueWaitMs: options.maxQueueWaitMs ?? 10000,
  };

  const groqRes = await tryGroq(prompt, opts);
  if (groqRes?.data) return groqRes as LLMCallResult<T>;

  const geminiRes = await tryGemini(prompt, opts);
  if (geminiRes?.data) return geminiRes as LLMCallResult<T>;

  const ollamaRes = await tryOllama(prompt, opts);
  if (ollamaRes?.data) return ollamaRes as LLMCallResult<T>;

  return { data: null, provider: 'none' };
}

