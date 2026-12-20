import type { Logical } from "lightweight-charts";

export type DrawingToolId =
  | "cursor"
  | "trendline"
  | "hline"
  | "ray"
  | "channel"
  | "fib"
  | "rect"
  | "longPos"
  | "shortPos"
  | "priceRange"
  | "text"
  | "ruler";

export type PersistedDrawingTool = Exclude<DrawingToolId, "cursor" | "ruler">;

const VALID_PERSISTED_TOOLS = new Set<string>([
  "trendline",
  "hline",
  "ray",
  "channel",
  "fib",
  "rect",
  "longPos",
  "shortPos",
  "priceRange",
  "text",
]);

export function isChartDrawingTool(value: unknown): value is PersistedDrawingTool {
  return typeof value === "string" && VALID_PERSISTED_TOOLS.has(value);
}

export function getDrawingsStorageKey(symbol: string): string {
  return `finpulse_chart_drawings_${symbol.trim().toUpperCase()}`;
}

export function parseSavedDrawings(raw: string | null): ChartDrawing[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (d): d is ChartDrawing =>
        Boolean(d) &&
        isChartDrawingTool(d.tool) &&
        Array.isArray(d.points) &&
        d.points.length > 0
    );
  } catch {
    return [];
  }
}

export type DrawingLineStyle = "solid" | "dashed" | "dotted";

export interface DrawingPoint {
  /** Unix timestamp (same time base as chart candles); interpolated for sub-bar/whitespace accuracy */
  time: number;
  price: number;
}

export interface DrawingStyle {
  color: string;
  lineWidth: number;
  lineStyle: DrawingLineStyle;
  fillOpacity?: number;
}

export interface ChartDrawing {
  id: string;
  tool: PersistedDrawingTool;
  points: DrawingPoint[];
  style: DrawingStyle;
  text?: string;
  locked?: boolean;
  hidden?: boolean;
  extendLeft?: boolean;
  extendRight?: boolean;
  /** Default TP/SL offsets stored via points: [entryStart, targetEnd, stopEnd] for longPos/shortPos */
}

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface CandleBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export const DRAWING_COLORS = [
  "#3b82f6", // Blue
  "#14b8a6", // Teal
  "#22c55e", // Green
  "#f59e0b", // Amber
  "#ef4444", // Red
  "#a855f7", // Purple
  "#e2e8f0", // Light neutral
];

export const FIB_LEVELS: Array<{ level: number; color: string; fill: string }> = [
  { level: 0, color: "#94a3b8", fill: "rgba(148, 163, 184, 0.08)" },
  { level: 0.236, color: "#f43f5e", fill: "rgba(244, 63, 94, 0.08)" },
  { level: 0.382, color: "#f59e0b", fill: "rgba(245, 158, 11, 0.08)" },
  { level: 0.5, color: "#22c55e", fill: "rgba(34, 197, 94, 0.09)" },
  { level: 0.618, color: "#14b8a6", fill: "rgba(20, 184, 166, 0.09)" },
  { level: 0.786, color: "#3b82f6", fill: "rgba(59, 130, 246, 0.08)" },
  { level: 1, color: "#a855f7", fill: "rgba(168, 85, 247, 0.07)" },
];

export const DEFAULT_TOOL_STYLE: Record<string, Partial<DrawingStyle>> = {
  trendline: { color: "#3b82f6", lineWidth: 1.5, lineStyle: "solid" },
  ray: { color: "#3b82f6", lineWidth: 1.5, lineStyle: "solid" },
  hline: { color: "#3b82f6", lineWidth: 1.5, lineStyle: "dashed" },
  channel: { color: "#3b82f6", lineWidth: 1.5, lineStyle: "solid", fillOpacity: 0.1 },
  fib: { color: "#3b82f6", lineWidth: 1, lineStyle: "solid" },
  rect: { color: "#3b82f6", lineWidth: 1.5, lineStyle: "solid", fillOpacity: 0.14 },
  longPos: { color: "#22c55e", lineWidth: 1.5, lineStyle: "solid" },
  shortPos: { color: "#ef4444", lineWidth: 1.5, lineStyle: "solid" },
  priceRange: { color: "#3b82f6", lineWidth: 1.5, lineStyle: "solid", fillOpacity: 0.14 },
  text: { color: "#3b82f6", lineWidth: 1.5, lineStyle: "solid" },
};

export function createDrawingId(): string {
  return `drw_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function formatDrawingPrice(price: number): string {
  if (!Number.isFinite(price)) return "0.00";
  const abs = Math.abs(price);
  if (abs === 0) return "0.00";
  if (abs < 0.01) return price.toFixed(6);
  if (abs < 2) return price.toFixed(4);
  return price.toFixed(2);
}

export function getAnnotationBoxLayout(
  anchor: ScreenPoint,
  text: string,
  paneHeight: number,
  measuredTextWidth?: number
) {
  const cleanText = text || "Note";
  const padX = 10;
  const estTextW = measuredTextWidth ?? Math.max(34, cleanText.length * 7.2);
  const boxW = Math.min(240, Math.max(54, estTextW + padX * 2));
  const boxH = 26;
  const gap = 4;
  const preferAboveY = anchor.y - boxH - gap;
  const flipBelow = preferAboveY < 6 && anchor.y + boxH + gap < paneHeight - 4;
  const by = flipBelow ? anchor.y + gap : Math.max(4, preferAboveY);
  const bx = anchor.x;
  return { bx, by, boxW, boxH, padX, flipBelow, cleanText };
}

export function getToolRequiredPoints(tool: DrawingToolId): number {
  switch (tool) {
    case "hline":
    case "text":
    case "longPos":
    case "shortPos":
      return 1;
    case "channel":
      return 3;
    case "cursor":
      return 0;
    default:
      return 2;
  }
}

export function getMedianBarStep(candles: CandleBar[]): number {
  if (candles.length < 2) return 86400;
  const diffs: number[] = [];
  const sampleCount = Math.min(candles.length - 1, 40);
  for (let i = candles.length - sampleCount; i < candles.length; i++) {
    const d = candles[i].time - candles[i - 1].time;
    if (d > 0) diffs.push(d);
  }
  if (!diffs.length) return 86400;
  diffs.sort((a, b) => a - b);
  return diffs[Math.floor(diffs.length / 2)];
}

/** Convert fractional logical index -> chart timestamp (interpolated or extrapolated into whitespace) */
export function logicalToTimestamp(logical: number, candles: CandleBar[]): number | null {
  if (!candles.length || !Number.isFinite(logical)) return null;
  if (candles.length === 1) {
    return candles[0].time + Math.round(logical * 86400);
  }
  const step = getMedianBarStep(candles);
  if (logical <= 0) {
    return candles[0].time + logical * step;
  }
  const lastIdx = candles.length - 1;
  if (logical >= lastIdx) {
    return candles[lastIdx].time + (logical - lastIdx) * step;
  }
  const i = Math.floor(logical);
  const frac = logical - i;
  const t0 = candles[i].time;
  const t1 = candles[i + 1].time;
  return t0 + frac * (t1 - t0);
}

/** Convert chart timestamp -> fractional logical index via binary search */
export function timestampToLogical(time: number, candles: CandleBar[]): number | null {
  if (!candles.length || !Number.isFinite(time)) return null;
  if (candles.length === 1) {
    return (time - candles[0].time) / 86400;
  }
  const step = getMedianBarStep(candles);
  if (time <= candles[0].time) {
    return (time - candles[0].time) / step;
  }
  const lastIdx = candles.length - 1;
  if (time >= candles[lastIdx].time) {
    return lastIdx + (time - candles[lastIdx].time) / step;
  }

  let lo = 0;
  let hi = lastIdx;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const mt = candles[mid].time;
    if (mt === time) return mid;
    if (mt < time) lo = mid + 1;
    else hi = mid - 1;
  }
  const i = Math.max(0, hi);
  const t0 = candles[i].time;
  const t1 = candles[i + 1].time;
  const span = t1 - t0 || step;
  return i + (time - t0) / span;
}

export function pointToScreen(
  pt: DrawingPoint,
  candles: CandleBar[],
  timeScale: { logicalToCoordinate: (l: Logical) => number | null },
  series: { priceToCoordinate: (p: number) => number | null }
): ScreenPoint | null {
  const logical = timestampToLogical(pt.time, candles);
  if (logical === null) return null;
  const x = timeScale.logicalToCoordinate(logical as Logical);
  const y = series.priceToCoordinate(pt.price);
  if (x === null || y === null || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x, y };
}

export function screenToPoint(
  x: number,
  y: number,
  candles: CandleBar[],
  timeScale: { coordinateToLogical: (x: number) => number | null },
  series: {
    coordinateToPrice: (y: number) => number | null;
    priceToCoordinate: (p: number) => number | null;
  },
  magnetEnabled: boolean
): { point: DrawingPoint; snappedCandleTime?: number } | null {
  const logical = timeScale.coordinateToLogical(x);
  const rawPrice = series.coordinateToPrice(y);
  if (logical === null || rawPrice === null || !Number.isFinite(logical) || !Number.isFinite(rawPrice)) {
    return null;
  }
  const time = logicalToTimestamp(logical, candles);
  if (time === null) return null;

  if (magnetEnabled && candles.length > 0) {
    const barIdx = Math.round(logical);
    if (barIdx >= 0 && barIdx < candles.length) {
      const bar = candles[barIdx];
      const barYList = [
        { price: bar.open, py: series.priceToCoordinate(bar.open) },
        { price: bar.high, py: series.priceToCoordinate(bar.high) },
        { price: bar.low, py: series.priceToCoordinate(bar.low) },
        { price: bar.close, py: series.priceToCoordinate(bar.close) },
      ];
      let bestPrice = rawPrice;
      let bestDist = Infinity;
      for (const cand of barYList) {
        if (cand.py === null) continue;
        const d = Math.abs(cand.py - y);
        if (d < bestDist) {
          bestDist = d;
          bestPrice = cand.price;
        }
      }
      if (bestDist <= 38) {
        return { point: { time: bar.time, price: bestPrice }, snappedCandleTime: bar.time };
      }
    }
  }

  return { point: { time, price: rawPrice } };
}

/**
 * Computes exact price offset from baseline (p0 -> p1) to p2 at p2's bar time.
 */
export function getChannelPriceOffset(
  p0: DrawingPoint,
  p1: DrawingPoint,
  p2: DrawingPoint,
  candles: CandleBar[]
): number {
  const l0 = timestampToLogical(p0.time, candles);
  const l1 = timestampToLogical(p1.time, candles);
  const l2 = timestampToLogical(p2.time, candles);
  if (l0 !== null && l1 !== null && l2 !== null && Math.abs(l1 - l0) > 1e-6) {
    const u = (l2 - l0) / (l1 - l0);
    const basePriceAtP2 = p0.price + u * (p1.price - p0.price);
    return p2.price - basePriceAtP2;
  }
  const dt = p1.time - p0.time;
  if (Math.abs(dt) > 1e-6) {
    const u = (p2.time - p0.time) / dt;
    const basePriceAtP2 = p0.price + u * (p1.price - p0.price);
    return p2.price - basePriceAtP2;
  }
  return p2.price - p0.price;
}

/**
 * Re-centers the 3rd channel control handle on the horizontal midpoint of the
 * opposite parallel boundary so it always sits directly on the channel line.
 */
export function normalizeChannelControlPoint(
  p0: DrawingPoint,
  p1: DrawingPoint,
  cursorPoint: DrawingPoint,
  candles: CandleBar[],
  fixedPriceOffset?: number
): DrawingPoint {
  const priceOffset =
    fixedPriceOffset !== undefined
      ? fixedPriceOffset
      : getChannelPriceOffset(p0, p1, cursorPoint, candles);
  const l0 = timestampToLogical(p0.time, candles);
  const l1 = timestampToLogical(p1.time, candles);
  const midTime =
    l0 !== null && l1 !== null
      ? logicalToTimestamp((l0 + l1) / 2, candles) ?? Math.round((p0.time + p1.time) / 2)
      : Math.round((p0.time + p1.time) / 2);
  const midBasePrice = (p0.price + p1.price) / 2;
  return {
    time: midTime,
    price: midBasePrice + priceOffset,
  };
}

export function getChannelOppositeEndpoints(
  p0: DrawingPoint,
  p1: DrawingPoint,
  p2: DrawingPoint,
  candles: CandleBar[]
) {
  const priceOffset = getChannelPriceOffset(p0, p1, p2, candles);
  return {
    priceOffset,
    p3: { time: p0.time, price: p0.price + priceOffset },
    p4: { time: p1.time, price: p1.price + priceOffset },
  };
}

/**
 * Extends a 2-point screen segment horizontally toward left/right pane edges
 * respecting true left/right ordering regardless of drawing direction.
 */
export function extendScreenSegment(
  a: ScreenPoint,
  b: ScreenPoint,
  paneWidth: number,
  paneHeight: number,
  extendLeft?: boolean,
  extendRight?: boolean
): [ScreenPoint, ScreenPoint] {
  if (!extendLeft && !extendRight) return [a, b];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (Math.abs(dx) < 0.01) {
    return [
      extendLeft ? { x: a.x, y: 0 } : a,
      extendRight ? { x: b.x, y: paneHeight } : b,
    ];
  }
  const leftPt = a.x <= b.x ? a : b;
  const rightPt = a.x <= b.x ? b : a;
  const slope = dy / dx;
  const start = extendLeft
    ? { x: -4, y: leftPt.y + (-4 - leftPt.x) * slope }
    : leftPt;
  const end = extendRight
    ? { x: paneWidth + 4, y: leftPt.y + (paneWidth + 4 - leftPt.x) * slope }
    : rightPt;
  return a.x <= b.x ? [start, end] : [end, start];
}

export function getPositionBoxLayout(
  drawing: ChartDrawing,
  candles: CandleBar[],
  timeScale: { logicalToCoordinate: (l: Logical) => number | null },
  series: { priceToCoordinate: (p: number) => number | null }
) {
  if (drawing.points.length < 3) return null;
  const pEntry = pointToScreen(drawing.points[0], candles, timeScale, series);
  const pTarget = pointToScreen(drawing.points[1], candles, timeScale, series);
  const pStop = pointToScreen(drawing.points[2], candles, timeScale, series);
  if (!pEntry || !pTarget || !pStop) return null;
  const left = Math.min(pEntry.x, pTarget.x);
  const right = Math.max(pEntry.x, pTarget.x);
  return {
    left,
    right: Math.max(right, left + 36),
    entryY: pEntry.y,
    targetY: pTarget.y,
    stopY: pStop.y,
    entryPrice: drawing.points[0].price,
    targetPrice: drawing.points[1].price,
    stopPrice: drawing.points[2].price,
  };
}

/** Euclidean distance from point P to segment AB */
function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Distance from point P to forward ray starting at A through B */
function distToRay(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
  if (t < 0) return Math.hypot(px - ax, py - ay);
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export interface HitTestResult {
  drawingId: string;
  handleIndex: number | null;
}

export function hitTestDrawings(
  x: number,
  y: number,
  drawings: ChartDrawing[],
  candles: CandleBar[],
  timeScale: { logicalToCoordinate: (l: Logical) => number | null },
  series: { priceToCoordinate: (p: number) => number | null },
  paneWidth: number,
  paneHeight: number,
  isTouch = false
): HitTestResult | null {
  const HANDLE_RADIUS = isTouch ? 16 : 9;
  const LINE_TOL = isTouch ? 14 : 8;

  // Iterate topmost (last) first
  for (let idx = drawings.length - 1; idx >= 0; idx--) {
    const d = drawings[idx];
    if (d.hidden) continue;

    // 1. Check control handles first
    for (let h = 0; h < d.points.length; h++) {
      const sp = pointToScreen(d.points[h], candles, timeScale, series);
      if (!sp) continue;
      if (Math.hypot(x - sp.x, y - sp.y) <= HANDLE_RADIUS) {
        return { drawingId: d.id, handleIndex: h };
      }
    }

    // 2. Body hit-tests
    const pts = d.points
      .map((p) => pointToScreen(p, candles, timeScale, series))
      .filter((p): p is ScreenPoint => p !== null);
    if (!pts.length) continue;

    switch (d.tool) {
      case "hline": {
        if (Math.abs(y - pts[0].y) <= LINE_TOL) {
          return { drawingId: d.id, handleIndex: null };
        }
        break;
      }
      case "trendline": {
        if (pts.length >= 2) {
          const [sa, sb] = extendScreenSegment(
            pts[0],
            pts[1],
            paneWidth,
            paneHeight,
            d.extendLeft,
            d.extendRight
          );
          if (distToSegment(x, y, sa.x, sa.y, sb.x, sb.y) <= LINE_TOL) {
            return { drawingId: d.id, handleIndex: null };
          }
        }
        break;
      }
      case "ray": {
        if (pts.length >= 2 && distToRay(x, y, pts[0].x, pts[0].y, pts[1].x, pts[1].y) <= LINE_TOL) {
          return { drawingId: d.id, handleIndex: null };
        }
        break;
      }
      case "channel": {
        if (pts.length >= 2 && d.points.length >= 2) {
          const [bStart, bEnd] = extendScreenSegment(
            pts[0],
            pts[1],
            paneWidth,
            paneHeight,
            d.extendLeft,
            d.extendRight
          );
          if (distToSegment(x, y, bStart.x, bStart.y, bEnd.x, bEnd.y) <= LINE_TOL) {
            return { drawingId: d.id, handleIndex: null };
          }
          if (d.points.length >= 3) {
            const { p3, p4 } = getChannelOppositeEndpoints(d.points[0], d.points[1], d.points[2], candles);
            const s3 = pointToScreen(p3, candles, timeScale, series);
            const s4 = pointToScreen(p4, candles, timeScale, series);
            if (s3 && s4) {
              const [oStart, oEnd] = extendScreenSegment(
                s3,
                s4,
                paneWidth,
                paneHeight,
                d.extendLeft,
                d.extendRight
              );
              const d2 = distToSegment(x, y, oStart.x, oStart.y, oEnd.x, oEnd.y);
              const dMid = distToSegment(
                x,
                y,
                (bStart.x + oStart.x) / 2,
                (bStart.y + oStart.y) / 2,
                (bEnd.x + oEnd.x) / 2,
                (bEnd.y + oEnd.y) / 2
              );
              if (Math.min(d2, dMid) <= LINE_TOL) return { drawingId: d.id, handleIndex: null };

              const minX = Math.min(bStart.x, bEnd.x);
              const maxX = Math.max(bStart.x, bEnd.x);
              if (x >= minX && x <= maxX) {
                const dx = bEnd.x - bStart.x;
                const t = Math.abs(dx) > 1e-4 ? (x - bStart.x) / dx : 0;
                const yBase = bStart.y + t * (bEnd.y - bStart.y);
                const yOpp = oStart.y + t * (oEnd.y - oStart.y);
                const yTop = Math.min(yBase, yOpp);
                const yBot = Math.max(yBase, yOpp);
                if (y >= yTop && y <= yBot) return { drawingId: d.id, handleIndex: null };
              }
            }
          }
        }
        break;
      }
      case "fib": {
        if (pts.length >= 2) {
          const left = Math.min(pts[0].x, pts[1].x);
          const spanWidth = Math.max(Math.abs(pts[1].x - pts[0].x), 80);
          const top = Math.min(pts[0].y, pts[1].y);
          const bottom = Math.max(pts[0].y, pts[1].y);
          if (x >= left - 4 && x <= left + spanWidth + 4 && y >= top - 6 && y <= bottom + 6) {
            return { drawingId: d.id, handleIndex: null };
          }
        }
        break;
      }
      case "rect":
      case "priceRange": {
        if (pts.length >= 2) {
          const left = Math.min(pts[0].x, pts[1].x);
          const right = Math.max(pts[0].x, pts[1].x);
          const top = Math.min(pts[0].y, pts[1].y);
          const bottom = Math.max(pts[0].y, pts[1].y);
          const tol = isTouch ? 10 : 4;
          if (x >= left - tol && x <= right + tol && y >= top - tol && y <= bottom + tol) {
            return { drawingId: d.id, handleIndex: null };
          }
        }
        break;
      }
      case "longPos":
      case "shortPos": {
        const box = getPositionBoxLayout(d, candles, timeScale, series);
        if (box) {
          const minY = Math.min(box.entryY, box.targetY, box.stopY);
          const maxY = Math.max(box.entryY, box.targetY, box.stopY);
          const tol = isTouch ? 10 : 4;
          if (x >= box.left - tol && x <= box.right + tol && y >= minY - tol && y <= maxY + tol) {
            return { drawingId: d.id, handleIndex: null };
          }
        }
        break;
      }
      case "text": {
        const layout = getAnnotationBoxLayout(pts[0], d.text || "Note", paneHeight);
        const pad = isTouch ? 8 : 4;
        if (
          x >= layout.bx - pad &&
          x <= layout.bx + layout.boxW + pad &&
          y >= Math.min(pts[0].y, layout.by) - pad &&
          y <= Math.max(pts[0].y, layout.by + layout.boxH) + pad
        ) {
          return { drawingId: d.id, handleIndex: null };
        }
        break;
      }
    }
  }

  return null;
}

export function formatBarDeltaLabel(p1: DrawingPoint, p2: DrawingPoint, candles: CandleBar[]): string {
  const l1 = timestampToLogical(p1.time, candles);
  const l2 = timestampToLogical(p2.time, candles);
  const bars = l1 !== null && l2 !== null ? Math.abs(Math.round(l2 - l1)) : 0;
  const diffSec = Math.abs(p2.time - p1.time);
  let dur = `${Math.round(diffSec / 60)}m`;
  if (diffSec >= 86400 * 30) dur = `${Math.round(diffSec / (86400 * 30))}mo`;
  else if (diffSec >= 86400) dur = `${Math.round(diffSec / 86400)}d`;
  else if (diffSec >= 3600) dur = `${Math.round(diffSec / 3600)}h`;
  return `${bars} bars · ${dur}`;
}
