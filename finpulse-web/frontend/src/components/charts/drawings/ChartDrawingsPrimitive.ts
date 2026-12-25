import type {
  ISeriesPrimitive,
  ISeriesPrimitiveAxisView,
  ISeriesPrimitivePaneRenderer,
  ISeriesPrimitivePaneView,
  SeriesAttachedParameter,
  SeriesPrimitivePaneViewZOrder,
  SeriesType,
  Time,
} from "lightweight-charts";
import type { CanvasRenderingTarget2D } from "fancy-canvas";
import {
  type CandleBar,
  type ChartDrawing,
  type DrawingLineStyle,
  type DrawingPoint,
  type ScreenPoint,
  FIB_LEVELS,
  extendScreenSegment,
  formatBarDeltaLabel,
  formatDrawingPrice,
  getAnnotationBoxLayout,
  getChannelOppositeEndpoints,
  getPositionBoxLayout,
  pointToScreen,
} from "./chartDrawings";

export interface DrawingsRenderState {
  drawings: ChartDrawing[];
  draftDrawing: ChartDrawing | null;
  selectedId: string | null;
  hoveredId: string | null;
  allLocked?: boolean;
  allHidden: boolean;
  candles: CandleBar[];
  snapPoint: DrawingPoint | null;
  measurePair: [DrawingPoint, DrawingPoint] | null;
  isDark: boolean;
  isTouchUI?: boolean;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return hex;
}

function applyStrokeStyle(ctx: CanvasRenderingContext2D, lineStyle: DrawingLineStyle, width: number) {
  ctx.lineWidth = width;
  if (lineStyle === "dashed") {
    ctx.setLineDash([6, 4]);
  } else if (lineStyle === "dotted") {
    ctx.setLineDash([2, 3]);
  } else {
    ctx.setLineDash([]);
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawTagPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  bgColor: string,
  textColor: string,
  borderColor?: string,
  bounds?: { width: number; height: number }
) {
  ctx.save();
  ctx.font = "600 11px 'JetBrains Mono', monospace";
  const metrics = ctx.measureText(text);
  const padX = 7;
  const w = metrics.width + padX * 2;
  const h = 20;
  let safeCx = cx;
  let safeCy = cy;
  if (bounds) {
    safeCx = Math.max(w / 2 + 6, Math.min(bounds.width - w / 2 - 6, safeCx));
    safeCy = Math.max(h / 2 + 6, Math.min(bounds.height - h / 2 - 6, safeCy));
  }
  const x = safeCx - w / 2;
  const y = safeCy - h / 2;

  ctx.fillStyle = bgColor;
  drawRoundedRect(ctx, x, y, w, h, 5);
  ctx.fill();

  if (borderColor) {
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.setLineDash([]);
    ctx.stroke();
  }

  ctx.fillStyle = textColor;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, safeCx, safeCy + 0.5);
  ctx.restore();
}

function extendRayToPaneBounds(
  a: ScreenPoint,
  b: ScreenPoint,
  width: number,
  height: number
): [ScreenPoint, ScreenPoint] | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) return null;
  const diag = Math.hypot(width, height) * 2 + 500;
  return [a, { x: b.x + (dx / len) * diag, y: b.y + (dy / len) * diag }];
}

class HLinePriceAxisView implements ISeriesPrimitiveAxisView {
  private _coord: number;
  private _label: string;
  private _bgColor: string;

  constructor(coord: number, price: number, color: string) {
    this._coord = coord;
    this._label = formatDrawingPrice(price);
    this._bgColor = color;
  }

  coordinate(): number {
    return this._coord;
  }
  fixedCoordinate(): number {
    return this._coord;
  }
  text(): string {
    return this._label;
  }
  textColor(): string {
    return "#ffffff";
  }
  backColor(): string {
    return this._bgColor;
  }
  visible(): boolean {
    return Number.isFinite(this._coord) && this._coord > 0;
  }
  tickVisible(): boolean {
    return true;
  }
}

class DrawingsPaneRenderer implements ISeriesPrimitivePaneRenderer {
  private _attached: SeriesAttachedParameter<Time, SeriesType>;
  private _state: DrawingsRenderState;

  constructor(attached: SeriesAttachedParameter<Time, SeriesType>, state: DrawingsRenderState) {
    this._attached = attached;
    this._state = state;
  }

  draw(target: CanvasRenderingTarget2D): void {
    target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
      const { chart, series } = this._attached;
      const timeScale = chart.timeScale();
      const {
        drawings,
        draftDrawing,
        selectedId,
        hoveredId,
        allLocked = false,
        allHidden,
        candles,
        snapPoint,
        measurePair,
        isDark,
        isTouchUI = false,
      } = this._state;

      const toScreen = (pt: DrawingPoint) => pointToScreen(pt, candles, timeScale, series);
      const pillBg = isDark ? "rgba(17, 17, 17, 0.92)" : "rgba(255, 255, 255, 0.95)";
      const pillText = isDark ? "#f8fafc" : "#0f172a";

      const renderDrawing = (d: ChartDrawing, isDraft: boolean) => {
        if (d.hidden) return;
        const pts = d.points.map(toScreen).filter((p): p is ScreenPoint => p !== null);
        if (!pts.length) return;

        const isSelected = !isDraft && d.id === selectedId;
        const isHovered = !isDraft && d.id === hoveredId;
        const isLocked = !isDraft && (allLocked || Boolean(d.locked));
        const color = d.style.color;
        const lineW = d.style.lineWidth || 1.5;

        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = color;
        applyStrokeStyle(ctx, d.style.lineStyle, lineW);

        switch (d.tool) {
          case "hline": {
            const y = pts[0].y;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(mediaSize.width, y);
            ctx.stroke();
            break;
          }
          case "trendline": {
            if (pts.length >= 2) {
              const [sa, sb] = extendScreenSegment(
                pts[0],
                pts[1],
                mediaSize.width,
                mediaSize.height,
                d.extendLeft,
                d.extendRight
              );
              ctx.beginPath();
              ctx.moveTo(sa.x, sa.y);
              ctx.lineTo(sb.x, sb.y);
              ctx.stroke();

              if (isDraft && d.points.length >= 2) {
                const delta = d.points[1].price - d.points[0].price;
                const pct = d.points[0].price ? (delta / d.points[0].price) * 100 : 0;
                if (Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) >= 24) {
                  drawTagPill(
                    ctx,
                    `${delta >= 0 ? "+" : "-"}${formatDrawingPrice(Math.abs(delta))} (${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%) · ${formatBarDeltaLabel(d.points[0], d.points[1], candles)}`,
                    (pts[0].x + pts[1].x) / 2,
                    (pts[0].y + pts[1].y) / 2 - 16,
                    pillBg,
                    pillText,
                    hexToRgba(color, 0.5),
                    mediaSize
                  );
                }
              }
            }
            break;
          }
          case "ray": {
            if (pts.length >= 2) {
              const span = extendRayToPaneBounds(pts[0], pts[1], mediaSize.width, mediaSize.height);
              if (span) {
                ctx.beginPath();
                ctx.moveTo(span[0].x, span[0].y);
                ctx.lineTo(span[1].x, span[1].y);
                ctx.stroke();
              }
            }
            break;
          }
          case "channel": {
            if (pts.length >= 2 && d.points.length >= 2) {
              const [bStart, bEnd] = extendScreenSegment(
                pts[0],
                pts[1],
                mediaSize.width,
                mediaSize.height,
                d.extendLeft,
                d.extendRight
              );

              if (d.points.length >= 3) {
                const { priceOffset, p3, p4 } = getChannelOppositeEndpoints(
                  d.points[0],
                  d.points[1],
                  d.points[2],
                  candles
                );
                const s3 = toScreen(p3);
                const s4 = toScreen(p4);
                if (s3 && s4) {
                  const [oStart, oEnd] = extendScreenSegment(
                    s3,
                    s4,
                    mediaSize.width,
                    mediaSize.height,
                    d.extendLeft,
                    d.extendRight
                  );

                  // Shaded interior polygon
                  ctx.fillStyle = hexToRgba(color, d.style.fillOpacity ?? 0.11);
                  ctx.beginPath();
                  ctx.moveTo(bStart.x, bStart.y);
                  ctx.lineTo(bEnd.x, bEnd.y);
                  ctx.lineTo(oEnd.x, oEnd.y);
                  ctx.lineTo(oStart.x, oStart.y);
                  ctx.closePath();
                  ctx.fill();

                  // Baseline & opposite rails
                  ctx.beginPath();
                  ctx.moveTo(bStart.x, bStart.y);
                  ctx.lineTo(bEnd.x, bEnd.y);
                  ctx.stroke();

                  ctx.beginPath();
                  ctx.moveTo(oStart.x, oStart.y);
                  ctx.lineTo(oEnd.x, oEnd.y);
                  ctx.stroke();

                  // Dashed 50% median line
                  ctx.save();
                  ctx.setLineDash([5, 4]);
                  ctx.strokeStyle = hexToRgba(color, 0.65);
                  ctx.lineWidth = Math.max(1, lineW * 0.75);
                  ctx.beginPath();
                  ctx.moveTo((bStart.x + oStart.x) / 2, (bStart.y + oStart.y) / 2);
                  ctx.lineTo((bEnd.x + oEnd.x) / 2, (bEnd.y + oEnd.y) / 2);
                  ctx.stroke();
                  ctx.restore();

                  // Corner markers & channel width pill when active
                  if (isSelected || isHovered || isDraft) {
                    ctx.save();
                    ctx.setLineDash([]);
                    ctx.fillStyle = isDark ? "#0a0a0a" : "#ffffff";
                    ctx.strokeStyle = hexToRgba(color, 0.8);
                    ctx.lineWidth = 1.5;
                    for (const corner of [s3, s4]) {
                      ctx.beginPath();
                      ctx.arc(corner.x, corner.y, 3, 0, Math.PI * 2);
                      ctx.fill();
                      ctx.stroke();
                    }

                    const handlePt = pts[2] ?? { x: (s3.x + s4.x) / 2, y: (s3.y + s4.y) / 2 };
                    const baseMidY = (pts[0].y + pts[1].y) / 2;
                    const labelY = handlePt.y <= baseMidY ? handlePt.y - 16 : handlePt.y + 16;
                    const midBasePrice = (d.points[0].price + d.points[1].price) / 2;
                    const pct = midBasePrice ? (Math.abs(priceOffset) / midBasePrice) * 100 : 0;
                    if (Math.abs(priceOffset) > 0) {
                      drawTagPill(
                        ctx,
                        `Width ${priceOffset >= 0 ? "+" : "-"}${formatDrawingPrice(Math.abs(priceOffset))} (${pct.toFixed(1)}%)`,
                        handlePt.x,
                        labelY,
                        pillBg,
                        pillText,
                        undefined,
                        mediaSize
                      );
                    }
                    ctx.restore();
                  }
                } else {
                  ctx.beginPath();
                  ctx.moveTo(bStart.x, bStart.y);
                  ctx.lineTo(bEnd.x, bEnd.y);
                  ctx.stroke();
                }
              } else {
                ctx.beginPath();
                ctx.moveTo(bStart.x, bStart.y);
                ctx.lineTo(bEnd.x, bEnd.y);
                ctx.stroke();
              }
            }
            break;
          }
          case "fib": {
            if (pts.length >= 2 && d.points.length >= 2) {
              const left = Math.min(pts[0].x, pts[1].x);
              const right = Math.max(pts[0].x, pts[1].x);
              const pStart = d.points[0].price;
              const pEnd = d.points[1].price;
              const diff = pEnd - pStart;

              ctx.save();
              ctx.setLineDash([4, 4]);
              ctx.strokeStyle = hexToRgba(color, 0.55);
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(pts[0].x, pts[0].y);
              ctx.lineTo(pts[1].x, pts[1].y);
              ctx.stroke();
              ctx.restore();

              const levelYs: { y: number; level: number; price: number; color: string; fill: string }[] = [];
              for (const lvl of FIB_LEVELS) {
                const lvlPrice = pEnd - diff * lvl.level;
                const ly = series.priceToCoordinate(lvlPrice);
                if (ly !== null) {
                  levelYs.push({ y: ly, level: lvl.level, price: lvlPrice, color: lvl.color, fill: lvl.fill });
                }
              }

              const spanWidth = Math.max(right - left, 80);
              for (let i = 0; i < levelYs.length - 1; i++) {
                const cur = levelYs[i];
                const nxt = levelYs[i + 1];
                ctx.fillStyle = nxt.fill;
                ctx.fillRect(left, Math.min(cur.y, nxt.y), spanWidth, Math.abs(nxt.y - cur.y));
              }

              const sortedLevels = [...levelYs].sort((a, b) => a.y - b.y);
              ctx.font = "600 10px 'JetBrains Mono', monospace";
              ctx.textBaseline = "bottom";
              ctx.textAlign = "left";
              let lastLabelY = -Infinity;
              for (const item of sortedLevels) {
                ctx.strokeStyle = item.color;
                ctx.lineWidth = item.level === 0.618 || item.level === 0.5 ? 1.5 : 1;
                ctx.setLineDash(item.level === 0 || item.level === 1 ? [] : [4, 3]);
                ctx.beginPath();
                ctx.moveTo(left, item.y);
                ctx.lineTo(left + spanWidth, item.y);
                ctx.stroke();

                if (item.y - lastLabelY >= 13) {
                  const text = `${item.level} (${formatDrawingPrice(item.price)})`;
                  const labelW = ctx.measureText(text).width + 6;
                  ctx.fillStyle = isDark ? "rgba(11, 11, 11, 0.72)" : "rgba(255, 255, 255, 0.85)";
                  ctx.fillRect(left + 4, item.y - 13, labelW, 12);
                  ctx.fillStyle = item.color;
                  ctx.fillText(text, left + 6, item.y - 2);
                  lastLabelY = item.y;
                }
              }
            }
            break;
          }
          case "rect": {
            if (pts.length >= 2 && d.points.length >= 2) {
              const x = Math.min(pts[0].x, pts[1].x);
              const y = Math.min(pts[0].y, pts[1].y);
              const w = Math.abs(pts[1].x - pts[0].x);
              const h = Math.abs(pts[1].y - pts[0].y);
              ctx.fillStyle = hexToRgba(color, d.style.fillOpacity ?? 0.14);
              ctx.fillRect(x, y, w, h);
              ctx.strokeRect(x, y, w, h);

              // Subtle 50% equilibrium line inside zone rectangles
              if (w >= 28 && h >= 24) {
                ctx.save();
                ctx.setLineDash([4, 4]);
                ctx.strokeStyle = hexToRgba(color, 0.45);
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(x, y + h / 2);
                ctx.lineTo(x + w, y + h / 2);
                ctx.stroke();
                ctx.restore();
              }

              // Zone range readout pill while placing, hovering, or selected
              if ((isSelected || isHovered || isDraft) && w >= 40) {
                const spanPrice = Math.abs(d.points[1].price - d.points[0].price);
                const lowPrice = Math.min(d.points[0].price, d.points[1].price);
                const pct = lowPrice ? (spanPrice / lowPrice) * 100 : 0;
                drawTagPill(
                  ctx,
                  `Zone ${formatDrawingPrice(spanPrice)} (${pct.toFixed(1)}%)`,
                  x + w / 2,
                  y - 14,
                  pillBg,
                  pillText,
                  hexToRgba(color, 0.5),
                  mediaSize
                );
              }
            }
            break;
          }
          case "longPos":
          case "shortPos": {
            const box = getPositionBoxLayout(d, candles, timeScale, series);
            if (box) {
              const w = box.right - box.left;
              const profitTop = Math.min(box.entryY, box.targetY);
              const profitH = Math.abs(box.targetY - box.entryY);
              const stopTop = Math.min(box.entryY, box.stopY);
              const stopH = Math.abs(box.stopY - box.entryY);

              // Profit region (emerald)
              ctx.fillStyle = "rgba(16, 185, 129, 0.18)";
              ctx.fillRect(box.left, profitTop, w, profitH);
              ctx.strokeStyle = "#10b981";
              ctx.lineWidth = 1;
              ctx.setLineDash([]);
              ctx.strokeRect(box.left, profitTop, w, profitH);

              // Stop Loss region (rose)
              ctx.fillStyle = "rgba(244, 63, 94, 0.18)";
              ctx.fillRect(box.left, stopTop, w, stopH);
              ctx.strokeStyle = "#f43f5e";
              ctx.strokeRect(box.left, stopTop, w, stopH);

              // Entry line
              ctx.strokeStyle = isDark ? "#e2e8f0" : "#334155";
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.moveTo(box.left, box.entryY);
              ctx.lineTo(box.right, box.entryY);
              ctx.stroke();

              const rewardAbs = Math.abs(box.targetPrice - box.entryPrice);
              const riskAbs = Math.abs(box.entryPrice - box.stopPrice);
              const rewardPct = box.entryPrice ? (rewardAbs / box.entryPrice) * 100 : 0;
              const riskPct = box.entryPrice ? (riskAbs / box.entryPrice) * 100 : 0;
              const rr = riskAbs > 0 ? rewardAbs / riskAbs : 0;
              const centerX = box.left + w / 2;

              if (w >= 65) {
                const compact = w < 145;
                if (profitH >= 15) {
                  drawTagPill(
                    ctx,
                    compact ? `+${rewardPct.toFixed(1)}% · ${rr.toFixed(1)}R` : `TP +${rewardPct.toFixed(1)}% · R/R ${rr.toFixed(2)}`,
                    centerX,
                    profitTop + profitH / 2,
                    "rgba(16, 185, 129, 0.9)",
                    "#ffffff",
                    undefined,
                    mediaSize
                  );
                }
                if (stopH >= 15) {
                  drawTagPill(
                    ctx,
                    compact ? `-${riskPct.toFixed(1)}%` : `SL -${riskPct.toFixed(1)}%`,
                    centerX,
                    stopTop + stopH / 2,
                    "rgba(244, 63, 94, 0.9)",
                    "#ffffff",
                    undefined,
                    mediaSize
                  );
                }
              }
            }
            break;
          }
          case "priceRange": {
            if (pts.length >= 2 && d.points.length >= 2) {
              const left = Math.min(pts[0].x, pts[1].x);
              const top = Math.min(pts[0].y, pts[1].y);
              const w = Math.max(8, Math.abs(pts[1].x - pts[0].x));
              const h = Math.max(8, Math.abs(pts[1].y - pts[0].y));
              const delta = d.points[1].price - d.points[0].price;
              const pct = d.points[0].price ? (delta / d.points[0].price) * 100 : 0;
              const boxColor = delta >= 0 ? "#22c55e" : "#ef4444";

              ctx.fillStyle = hexToRgba(boxColor, 0.14);
              ctx.fillRect(left, top, w, h);
              ctx.strokeStyle = boxColor;
              ctx.setLineDash([4, 3]);
              ctx.strokeRect(left, top, w, h);

              const label = `${delta >= 0 ? "+" : "-"}${formatDrawingPrice(Math.abs(delta))} (${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%)`;
              drawTagPill(ctx, label, left + w / 2, top + h / 2, boxColor, "#ffffff", undefined, mediaSize);
            }
            break;
          }
          case "text": {
            const labelText = d.text || "Note";
            ctx.save();
            ctx.font = "600 12px 'Inter', system-ui, sans-serif";
            const metrics = ctx.measureText(labelText);
            const layout = getAnnotationBoxLayout(pts[0], labelText, mediaSize.height, metrics.width);
            const bx = Math.min(Math.max(6, layout.bx), Math.max(6, mediaSize.width - layout.boxW - 6));
            const by = layout.by;

            ctx.fillStyle = isDark ? "rgba(17, 17, 17, 0.85)" : "rgba(255, 255, 255, 0.92)";
            drawRoundedRect(ctx, bx, by, layout.boxW, layout.boxH, 6);
            ctx.fill();
            ctx.strokeStyle = hexToRgba(color, 0.75);
            ctx.lineWidth = 1;
            ctx.setLineDash([]);
            ctx.stroke();

            ctx.fillStyle = color;
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillText(layout.cleanText, bx + layout.padX, by + layout.boxH / 2 + 0.5);
            ctx.restore();
            break;
          }
        }

        // Anchor control handles when hovered, selected, or drafting channel
        if (isSelected || isHovered || (isDraft && (d.tool === "channel" || isTouchUI))) {
          ctx.save();
          ctx.setLineDash([]);
          const baseRadius = isTouchUI ? (isSelected ? 6.5 : 5.5) : (isSelected ? 5 : 4);
          for (const hp of pts) {
            ctx.fillStyle = isDark ? "#0a0a0a" : "#ffffff";
            ctx.strokeStyle = isLocked
              ? "#f59e0b"
              : isSelected
              ? "#3b82f6"
              : color;
            ctx.lineWidth = isSelected ? 2.5 : 2;
            ctx.beginPath();
            ctx.arc(hp.x, hp.y, baseRadius, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }

        ctx.restore();
      };

      if (!allHidden) {
        for (const d of drawings) {
          renderDrawing(d, false);
        }
      }
      if (draftDrawing) {
        renderDrawing(draftDrawing, true);
      }

      // Measure Ruler overlay
      if (measurePair) {
        const s1 = toScreen(measurePair[0]);
        const s2 = toScreen(measurePair[1]);
        if (s1 && s2) {
          const delta = measurePair[1].price - measurePair[0].price;
          const pct = measurePair[0].price ? (delta / measurePair[0].price) * 100 : 0;
          const positive = delta >= 0;
          const boxColor = positive ? "#3b82f6" : "#f43f5e";
          const x = Math.min(s1.x, s2.x);
          const y = Math.min(s1.y, s2.y);
          const w = Math.abs(s2.x - s1.x);
          const h = Math.abs(s2.y - s1.y);

          ctx.save();
          ctx.fillStyle = hexToRgba(boxColor, 0.14);
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = boxColor;
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(x, y, w, h);

          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(s1.x, s2.y);
          ctx.lineTo(s2.x, s2.y);
          ctx.moveTo(s2.x, s1.y);
          ctx.lineTo(s2.x, s2.y);
          ctx.stroke();

          const text = `${positive ? "+" : "-"}${formatDrawingPrice(Math.abs(delta))} (${positive ? "+" : ""}${pct.toFixed(2)}%) · ${formatBarDeltaLabel(measurePair[0], measurePair[1], candles)}`;
          drawTagPill(ctx, text, x + w / 2, y + h / 2, boxColor, "#ffffff", undefined, mediaSize);
          ctx.restore();
        }
      }

      // OHLC Magnet Snap ring
      if (snapPoint) {
        const sp = toScreen(snapPoint);
        if (sp) {
          ctx.save();
          ctx.strokeStyle = "#38bdf8";
          ctx.fillStyle = "rgba(56, 189, 248, 0.25)";
          ctx.lineWidth = 2;
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }
    });
  }
}

class DrawingsPaneView implements ISeriesPrimitivePaneView {
  private _primitive: ChartDrawingsPrimitive;

  constructor(primitive: ChartDrawingsPrimitive) {
    this._primitive = primitive;
  }

  zOrder(): SeriesPrimitivePaneViewZOrder {
    return "top";
  }

  renderer(): ISeriesPrimitivePaneRenderer | null {
    const attached = this._primitive.attachedParam;
    if (!attached) return null;
    return new DrawingsPaneRenderer(attached, this._primitive.state);
  }
}

export class ChartDrawingsPrimitive implements ISeriesPrimitive<Time> {
  private _attached: SeriesAttachedParameter<Time, SeriesType> | null = null;
  private _paneViews: DrawingsPaneView[];
  private _priceAxisViews: ISeriesPrimitiveAxisView[] = [];
  private _state: DrawingsRenderState;

  constructor(initialState: DrawingsRenderState) {
    this._state = initialState;
    this._paneViews = [new DrawingsPaneView(this)];
  }

  get attachedParam(): SeriesAttachedParameter<Time, SeriesType> | null {
    return this._attached;
  }

  get state(): DrawingsRenderState {
    return this._state;
  }

  attached(param: SeriesAttachedParameter<Time, SeriesType>): void {
    this._attached = param;
    this.updateAllViews();
  }

  detached(): void {
    this._attached = null;
  }

  setState(next: DrawingsRenderState): void {
    this._state = next;
    this.updateAllViews();
    this._attached?.requestUpdate();
  }

  updateAllViews(): void {
    if (!this._attached) {
      this._priceAxisViews = [];
      return;
    }
    const { series } = this._attached;
    const { drawings, draftDrawing, selectedId, allHidden } = this._state;
    const nextAxisViews: ISeriesPrimitiveAxisView[] = [];

    if (!allHidden) {
      for (const d of drawings) {
        if (d.hidden) continue;
        if (d.tool === "hline" && d.points[0]) {
          const y = series.priceToCoordinate(d.points[0].price);
          if (y !== null) {
            nextAxisViews.push(new HLinePriceAxisView(y, d.points[0].price, d.style.color));
          }
        } else if ((d.tool === "longPos" || d.tool === "shortPos") && d.id === selectedId && d.points.length >= 3) {
          const yEntry = series.priceToCoordinate(d.points[0].price);
          const yTarget = series.priceToCoordinate(d.points[1].price);
          const yStop = series.priceToCoordinate(d.points[2].price);
          if (yEntry !== null) nextAxisViews.push(new HLinePriceAxisView(yEntry, d.points[0].price, "#64748b"));
          if (yTarget !== null) nextAxisViews.push(new HLinePriceAxisView(yTarget, d.points[1].price, "#10b981"));
          if (yStop !== null) nextAxisViews.push(new HLinePriceAxisView(yStop, d.points[2].price, "#f43f5e"));
        }
      }
    }

    if (draftDrawing && draftDrawing.tool === "hline" && draftDrawing.points[0]) {
      const y = series.priceToCoordinate(draftDrawing.points[0].price);
      if (y !== null) {
        nextAxisViews.push(new HLinePriceAxisView(y, draftDrawing.points[0].price, draftDrawing.style.color));
      }
    }

    this._priceAxisViews = nextAxisViews;
  }

  paneViews(): readonly ISeriesPrimitivePaneView[] {
    return this._paneViews;
  }

  priceAxisViews(): readonly ISeriesPrimitiveAxisView[] {
    return this._priceAxisViews;
  }
}
