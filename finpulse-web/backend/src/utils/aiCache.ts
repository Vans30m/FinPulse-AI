// src/utils/aiCache.ts
//
// Persistent dual-layer (memory + filesystem) AI response cache with
// singleflight in-flight request deduplication and stale-read support.
// Persisting to ./cache/ai prevents dev restarts / reloads from wiping
// cached AI outputs and triggering burst rate-limit errors.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/** Default TTL (ms) – 1 day */
export const DEFAULT_AI_CACHE_TTL = Number(process.env.AI_CACHE_TTL_MS) || 24 * 60 * 60 * 1000; // 86400000 ms

interface CacheEntry<T = any> {
  data: T;
  expiresAt: number;
}

/** Simple in-memory cache */
const aiCache = new Map<string, CacheEntry>();

/** In-flight singleflight map to coalesce concurrent uncached calls */
const inFlightRequests = new Map<string, Promise<any>>();

/** Max number of entries kept in memory before oldest are evicted */
const MAX_CACHE_ENTRIES = 300;

const AI_DISK_CACHE_DIR = path.resolve('./cache/ai');
try {
  if (!fs.existsSync(AI_DISK_CACHE_DIR)) {
    fs.mkdirSync(AI_DISK_CACHE_DIR, { recursive: true });
  }
} catch {
  // Non-fatal if filesystem is read-only
}

function getDiskFilePath(key: string): string {
  const safePrefix = key.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 64);
  const hash = crypto.createHash('sha1').update(key).digest('hex').slice(0, 12);
  return path.join(AI_DISK_CACHE_DIR, `${safePrefix}_${hash}.json`);
}

function readDiskEntry<T = any>(key: string): CacheEntry<T> | null {
  try {
    const filePath = getDiskFilePath(key);
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (parsed && typeof parsed.expiresAt === 'number' && parsed.data !== undefined) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writeDiskEntry<T = any>(key: string, entry: CacheEntry<T>): void {
  try {
    if (!fs.existsSync(AI_DISK_CACHE_DIR)) {
      fs.mkdirSync(AI_DISK_CACHE_DIR, { recursive: true });
    }
    fs.writeFileSync(getDiskFilePath(key), JSON.stringify(entry), 'utf-8');
  } catch {
    // Non-fatal disk write error
  }
}

function enforceMemoryCap(): void {
  while (aiCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = aiCache.keys().next().value;
    if (!oldestKey) break;
    aiCache.delete(oldestKey);
  }
}

/** Get cached data for a key, or null if missing/expired */
export function getAiCache<T = any>(key: string): T | null {
  const now = Date.now();
  const memEntry = aiCache.get(key);
  if (memEntry) {
    if (now <= memEntry.expiresAt) {
      return memEntry.data as T;
    }
    aiCache.delete(key);
  }

  const diskEntry = readDiskEntry<T>(key);
  if (diskEntry && now <= diskEntry.expiresAt) {
    aiCache.set(key, diskEntry);
    enforceMemoryCap();
    return diskEntry.data;
  }

  return null;
}

/**
 * Retrieve previously cached data even if expired (for graceful degradation
 * without resorting to static mock data).
 */
export function getStaleAiCache<T = any>(key: string): T | null {
  const memEntry = aiCache.get(key);
  if (memEntry && memEntry.data !== undefined) {
    return memEntry.data as T;
  }
  const diskEntry = readDiskEntry<T>(key);
  return diskEntry ? diskEntry.data : null;
}

/** Store data in memory and disk cache with optional custom TTL */
export function setAiCache<T = any>(key: string, data: T, ttlMs = DEFAULT_AI_CACHE_TTL): void {
  const entry: CacheEntry<T> = { data, expiresAt: Date.now() + ttlMs };
  aiCache.set(key, entry);
  enforceMemoryCap();
  writeDiskEntry(key, entry);
}

/**
 * Deduplicate concurrent requests for the same key so burst traffic only
 * executes the upstream producer once.
 */
export function withInFlightDedup<T>(key: string, producer: () => Promise<T>): Promise<T> {
  const existing = inFlightRequests.get(key);
  if (existing) {
    return existing as Promise<T>;
  }

  const promise = producer().finally(() => {
    inFlightRequests.delete(key);
  });
  inFlightRequests.set(key, promise);
  return promise;
}

/** Clear the entire AI cache (memory + disk) – useful for dev */
export function clearAiCache(): void {
  aiCache.clear();
  try {
    if (fs.existsSync(AI_DISK_CACHE_DIR)) {
      for (const file of fs.readdirSync(AI_DISK_CACHE_DIR)) {
        if (file.endsWith('.json')) {
          fs.unlinkSync(path.join(AI_DISK_CACHE_DIR, file));
        }
      }
    }
  } catch {
    // Non-fatal cleanup error
  }
}
