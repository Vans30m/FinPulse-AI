import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  type CandleBar,
  type ChartDrawing,
  extendScreenSegment,
  formatDrawingPrice,
  getAnnotationBoxLayout,
  getChannelOppositeEndpoints,
  getChannelPriceOffset,
  getDrawingsStorageKey,
  getMedianBarStep,
  getToolRequiredPoints,
  hitTestDrawings,
  isChartDrawingTool,
  logicalToTimestamp,
  normalizeChannelControlPoint,
  parseSavedDrawings,
  screenToPoint,
  timestampToLogical,
} from "../src/components/charts/drawings/chartDrawings.ts";

const SAMPLE_CANDLES: CandleBar[] = [
  { time: 1700000000, open: 100, high: 105, low: 98, close: 103 },
  { time: 1700086400, open: 103, high: 108, low: 101, close: 107 },
  { time: 1700172800, open: 107, high: 112, low: 106, close: 110 },
  { time: 1700259200, open: 110, high: 114, low: 104, close: 105 },
];

const mockTimeScale = {
  logicalToCoordinate: (l: number) => 50 + l * 40,
  coordinateToLogical: (x: number) => (x - 50) / 40,
};

const mockSeries = {
  priceToCoordinate: (p: number) => 300 - (p - 90) * 10,
  coordinateToPrice: (y: number) => 90 + (300 - y) / 10,
};

describe("chartDrawings coordinate & snap helpers", () => {
  it("computes median step and round-trips timestamps across bars and future whitespace", () => {
    assert.equal(getMedianBarStep(SAMPLE_CANDLES), 86400);

    const exact = logicalToTimestamp(1, SAMPLE_CANDLES);
    assert.equal(exact, 1700086400);
    assert.equal(timestampToLogical(exact!, SAMPLE_CANDLES), 1);

    const midpoint = logicalToTimestamp(1.5, SAMPLE_CANDLES);
    assert.equal(midpoint, 1700129600);
    assert.equal(timestampToLogical(midpoint!, SAMPLE_CANDLES), 1.5);

    const future = logicalToTimestamp(6, SAMPLE_CANDLES);
    assert.equal(future, 1700259200 + 3 * 86400);
    assert.equal(timestampToLogical(future!, SAMPLE_CANDLES), 6);
  });

  it("snaps to nearest candle OHLC price when magnet mode is enabled", () => {
    const snapped = screenToPoint(92, 124, SAMPLE_CANDLES, mockTimeScale, mockSeries, true);
    assert.ok(snapped);
    assert.equal(snapped.point.price, 108);
    assert.equal(snapped.snappedCandleTime, 1700086400);

    const free = screenToPoint(92, 124, SAMPLE_CANDLES, mockTimeScale, mockSeries, false);
    assert.ok(free);
    assert.ok(Math.abs(free.point.price - 107.6) < 0.01);
    assert.equal(free.snappedCandleTime, undefined);
  });

  it("validates retained tools and rejects pruned legacy tool names", () => {
    assert.equal(getToolRequiredPoints("cursor"), 0);
    assert.equal(getToolRequiredPoints("hline"), 1);
    assert.equal(getToolRequiredPoints("text"), 1);
    assert.equal(getToolRequiredPoints("longPos"), 1);
    assert.equal(getToolRequiredPoints("shortPos"), 1);
    assert.equal(getToolRequiredPoints("trendline"), 2);
    assert.equal(getToolRequiredPoints("ray"), 2);
    assert.equal(getToolRequiredPoints("fib"), 2);
    assert.equal(getToolRequiredPoints("rect"), 2);
    assert.equal(getToolRequiredPoints("priceRange"), 2);
    assert.equal(getToolRequiredPoints("ruler"), 2);
    assert.equal(getToolRequiredPoints("channel"), 3);

    assert.equal(isChartDrawingTool("trendline"), true);
    assert.equal(isChartDrawingTool("channel"), true);
    assert.equal(isChartDrawingTool("priceRange"), true);
    assert.equal(isChartDrawingTool("brush"), false);
    assert.equal(isChartDrawingTool("markerBuy"), false);
    assert.equal(isChartDrawingTool("cursor"), false);
  });

  it("centers parallel channel handle on opposite rail and supports extension", () => {
    const p0 = { time: 1700000000, price: 100 };
    const p1 = { time: 1700172800, price: 110 };
    const cursorP2 = { time: 1700172800, price: 98 };

    assert.equal(getChannelPriceOffset(p0, p1, cursorP2, SAMPLE_CANDLES), -12);

    const centered = normalizeChannelControlPoint(p0, p1, cursorP2, SAMPLE_CANDLES);
    assert.equal(centered.time, 1700086400);
    assert.equal(centered.price, 93);

    const { priceOffset, p3, p4 } = getChannelOppositeEndpoints(p0, p1, centered, SAMPLE_CANDLES);
    assert.equal(priceOffset, -12);
    assert.deepEqual(p3, { time: 1700000000, price: 88 });
    assert.deepEqual(p4, { time: 1700172800, price: 98 });

    const channel: ChartDrawing = {
      id: "chan-1",
      tool: "channel",
      points: [p0, p1, centered],
      style: { color: "#3b82f6", lineWidth: 1.5, lineStyle: "solid", fillOpacity: 0.1 },
    };
    const handle2Hit = hitTestDrawings(90, 270, [channel], SAMPLE_CANDLES, mockTimeScale, mockSeries, 500, 400);
    assert.deepEqual(handle2Hit, { drawingId: "chan-1", handleIndex: 2 });

    const [extStart, extEnd] = extendScreenSegment({ x: 50, y: 200 }, { x: 130, y: 120 }, 500, 400, false, true);
    assert.deepEqual(extStart, { x: 50, y: 200 });
    assert.equal(extEnd.x, 504);
  });

  it("formats prices cleanly and hit-tests all retained tools accurately", () => {
    assert.equal(formatDrawingPrice(588.7), "588.70");
    assert.equal(formatDrawingPrice(1.08423), "1.0842");
    assert.equal(formatDrawingPrice(0.004521), "0.004521");
    assert.equal(formatDrawingPrice(0), "0.00");

    const flipped = getAnnotationBoxLayout({ x: 100, y: 12 }, "Breakout", 400);
    assert.equal(flipped.flipBelow, true);
    assert.ok(flipped.by > 12);

    const drawings: ChartDrawing[] = [
      {
        id: "hline-hidden",
        tool: "hline",
        points: [{ time: 1700000000, price: 105 }],
        style: { color: "#3b82f6", lineWidth: 1.5, lineStyle: "dashed" },
        hidden: true,
      },
      {
        id: "trend-ext",
        tool: "trendline",
        points: [
          { time: 1700000000, price: 100 }, // (50, 200)
          { time: 1700086400, price: 105 }, // (90, 150)
        ],
        style: { color: "#3b82f6", lineWidth: 1.5, lineStyle: "solid" },
        extendRight: true,
      },
      {
        id: "ray-1",
        tool: "ray",
        points: [
          { time: 1700000000, price: 96 }, // (50, 240)
          { time: 1700086400, price: 96 }, // (90, 240)
        ],
        style: { color: "#3b82f6", lineWidth: 1.5, lineStyle: "solid" },
      },
      {
        id: "fib-narrow",
        tool: "fib",
        points: [
          { time: 1700000000, price: 100 }, // (50, 200)
          { time: 1700000000, price: 110 }, // (50, 100) -> 80px wide minimum
        ],
        style: { color: "#3b82f6", lineWidth: 1, lineStyle: "solid" },
      },
      {
        id: "rect-zone",
        tool: "rect",
        points: [
          { time: 1700172800, price: 110 }, // (130, 100)
          { time: 1700259200, price: 105 }, // (170, 150)
        ],
        style: { color: "#3b82f6", lineWidth: 1.5, lineStyle: "solid", fillOpacity: 0.14 },
      },
      {
        id: "long-1",
        tool: "longPos",
        points: [
          { time: 1700000000, price: 94 }, // entry (50, 260)
          { time: 1700172800, price: 98 }, // tp    (130, 220)
          { time: 1700172800, price: 92 }, // sl    (130, 280)
        ],
        style: { color: "#22c55e", lineWidth: 1.5, lineStyle: "solid" },
      },
      {
        id: "note-top",
        tool: "text",
        points: [{ time: 1700259200, price: 118.5 }], // (170, 15) -> flipped below
        style: { color: "#3b82f6", lineWidth: 1.5, lineStyle: "solid" },
        text: "Target",
      },
    ];

    // Hidden hline skipped
    assert.equal(hitTestDrawings(220, 150, [drawings[0]], SAMPLE_CANDLES, mockTimeScale, mockSeries, 500, 400), null);
    // Extended trendline far right (150, 75)
    assert.deepEqual(hitTestDrawings(150, 75, drawings, SAMPLE_CANDLES, mockTimeScale, mockSeries, 500, 400), {
      drawingId: "trend-ext",
      handleIndex: null,
    });
    // Forward ray to the right of p1
    assert.deepEqual(hitTestDrawings(200, 240, drawings, SAMPLE_CANDLES, mockTimeScale, mockSeries, 500, 400), {
      drawingId: "ray-1",
      handleIndex: null,
    });
    // Narrow fib hits across 80px minimum span (x = 110, y = 150)
    assert.deepEqual(hitTestDrawings(110, 150, drawings, SAMPLE_CANDLES, mockTimeScale, mockSeries, 500, 400), {
      drawingId: "fib-narrow",
      handleIndex: null,
    });
    // Rect zone body hit
    assert.deepEqual(hitTestDrawings(150, 125, drawings, SAMPLE_CANDLES, mockTimeScale, mockSeries, 500, 400), {
      drawingId: "rect-zone",
      handleIndex: null,
    });
    // Long position TP handle & body
    assert.deepEqual(hitTestDrawings(131, 221, drawings, SAMPLE_CANDLES, mockTimeScale, mockSeries, 500, 400), {
      drawingId: "long-1",
      handleIndex: 1,
    });
    // Flipped text note below anchor y=15 (around y=30)
    assert.deepEqual(hitTestDrawings(188, 30, drawings, SAMPLE_CANDLES, mockTimeScale, mockSeries, 500, 400), {
      drawingId: "note-top",
      handleIndex: null,
    });
    // Touch forgiveness catches 13px handle offset
    assert.equal(hitTestDrawings(63, 200, [drawings[1]], SAMPLE_CANDLES, mockTimeScale, mockSeries, 500, 400, false), null);
    assert.deepEqual(hitTestDrawings(63, 200, [drawings[1]], SAMPLE_CANDLES, mockTimeScale, mockSeries, 500, 400, true), {
      drawingId: "trend-ext",
      handleIndex: 0,
    });
  });

  it("normalizes storage keys and safely filters saved drawings payload", () => {
    assert.equal(getDrawingsStorageKey(" pgel.ns "), "finpulse_chart_drawings_PGEL.NS");
    assert.deepEqual(parseSavedDrawings(null), []);
    assert.deepEqual(parseSavedDrawings("{bad json"), []);

    const payload = JSON.stringify([
      {
        id: "ok-1",
        tool: "trendline",
        points: [
          { time: 1700000000, price: 100 },
          { time: 1700086400, price: 105 },
        ],
        style: { color: "#3b82f6", lineWidth: 1.5, lineStyle: "solid" },
      },
      {
        id: "legacy-removed",
        tool: "brush",
        points: [{ time: 1700000000, price: 100 }],
        style: { color: "#3b82f6", lineWidth: 2, lineStyle: "solid" },
      },
      {
        id: "empty-points",
        tool: "hline",
        points: [],
        style: { color: "#3b82f6", lineWidth: 1.5, lineStyle: "dashed" },
      },
    ]);

    const parsed = parseSavedDrawings(payload);
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].id, "ok-1");
  });
});
