import React from "react";
import { Lock, Unlock, Trash2, Edit3 } from "lucide-react";
import {
  type ChartDrawing,
  type DrawingLineStyle,
  DRAWING_COLORS,
} from "./chartDrawings";

interface DrawingPropertiesBarProps {
  drawing: ChartDrawing;
  isLocked?: boolean;
  onUpdateStyle: (patch: Partial<ChartDrawing["style"]>) => void;
  onUpdateDrawing?: (patch: Partial<ChartDrawing>) => void;
  onToggleLock: () => void;
  onEditText: () => void;
  onDelete: () => void;
}

export const DrawingPropertiesBar: React.FC<DrawingPropertiesBarProps> = ({
  drawing,
  isLocked: isLockedProp,
  onUpdateStyle,
  onUpdateDrawing,
  onToggleLock,
  onEditText,
  onDelete,
}) => {
  const locked = isLockedProp ?? Boolean(drawing.locked);
  const showWidthAndDash = drawing.tool !== "text";
  const showExtend =
    (drawing.tool === "channel" || drawing.tool === "trendline") &&
    Boolean(onUpdateDrawing);
  const editDisabledClass = locked ? "opacity-40 cursor-not-allowed pointer-events-none" : "";

  return (
    <div
      className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 max-w-[calc(100%-12px)] flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 lg:gap-2 px-2 py-1 sm:px-2.5 sm:py-1.5 lg:px-3 rounded-xl border border-slate-200 dark:border-[#242424] bg-white/95 dark:bg-[#141414]/95 backdrop-blur-md shadow-lg text-xs"
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Color Swatches */}
      <div className={`flex items-center gap-1 pr-1.5 border-r border-slate-200 dark:border-[#242424] ${editDisabledClass}`}>
        {DRAWING_COLORS.map((hex) => {
          const active = drawing.style.color.toLowerCase() === hex.toLowerCase();
          return (
            <button
              key={hex}
              type="button"
              disabled={locked}
              onClick={() => onUpdateStyle({ color: hex })}
              title={`Color ${hex}`}
              className={`w-4 h-4 lg:w-[18px] lg:h-[18px] rounded-full border transition-transform cursor-pointer ${
                active ? "scale-110 ring-2 ring-blue-500 ring-offset-1 dark:ring-offset-[#141414]" : "border-slate-300 dark:border-white/20 hover:scale-105"
              }`}
              style={{ backgroundColor: hex }}
            />
          );
        })}
      </div>

      {/* Stroke Width */}
      {showWidthAndDash && (
        <div className={`flex items-center gap-0.5 pr-1.5 border-r border-slate-200 dark:border-[#242424] ${editDisabledClass}`}>
          {[1, 2, 3].map((w) => (
            <button
              key={w}
              type="button"
              disabled={locked}
              onClick={() => onUpdateStyle({ lineWidth: w })}
              title={`Line width ${w}px`}
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold transition-colors cursor-pointer ${
                Math.round(drawing.style.lineWidth) === w
                  ? "bg-blue-600/15 text-blue-600 dark:bg-blue-400/20 dark:text-blue-400"
                  : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5"
              }`}
            >
              {w}px
            </button>
          ))}
        </div>
      )}

      {/* Dash Style */}
      {showWidthAndDash && (
        <div className={`flex items-center gap-0.5 pr-1.5 border-r border-slate-200 dark:border-[#242424] ${editDisabledClass}`}>
          {(["solid", "dashed", "dotted"] as DrawingLineStyle[]).map((ls) => (
            <button
              key={ls}
              type="button"
              disabled={locked}
              onClick={() => onUpdateStyle({ lineStyle: ls })}
              title={`Style: ${ls}`}
              className={`w-6 h-5 rounded flex items-center justify-center transition-colors cursor-pointer ${
                drawing.style.lineStyle === ls
                  ? "bg-blue-600/15 text-blue-600 dark:bg-blue-400/20 dark:text-blue-400"
                  : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5"
              }`}
            >
              <span
                className="w-3.5 border-t-2 border-current"
                style={{ borderStyle: ls }}
              />
            </button>
          ))}
        </div>
      )}

      {/* Extend Left / Right (Trendline & Channel) */}
      {showExtend && onUpdateDrawing && (
        <div className={`flex items-center gap-0.5 pr-1.5 border-r border-slate-200 dark:border-[#242424] ${editDisabledClass}`}>
          <button
            type="button"
            disabled={locked}
            onClick={() => onUpdateDrawing({ extendLeft: !drawing.extendLeft })}
            title="Extend Left"
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold transition-colors cursor-pointer ${
              drawing.extendLeft
                ? "bg-blue-600/15 text-blue-600 dark:bg-blue-400/20 dark:text-blue-400"
                : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5"
            }`}
          >
            ←Ext
          </button>
          <button
            type="button"
            disabled={locked}
            onClick={() => onUpdateDrawing({ extendRight: !drawing.extendRight })}
            title="Extend Right"
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold transition-colors cursor-pointer ${
              drawing.extendRight
                ? "bg-blue-600/15 text-blue-600 dark:bg-blue-400/20 dark:text-blue-400"
                : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5"
            }`}
          >
            Ext→
          </button>
        </div>
      )}

      {/* Edit Text */}
      {drawing.tool === "text" && (
        <button
          type="button"
          disabled={locked}
          onClick={onEditText}
          title="Edit Text"
          className={`p-1 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer ${editDisabledClass}`}
        >
          <Edit3 className="w-3.5 h-3.5" />
        </button>
      )}

      {/* Lock / Unlock Drawing (always enabled so locked drawings can always be unlocked) */}
      <button
        type="button"
        onClick={onToggleLock}
        title={locked ? "Unlock Drawing" : "Lock Drawing"}
        className={`flex items-center gap-1 px-1.5 py-1 rounded-md transition-colors cursor-pointer ${
          locked
            ? "bg-amber-500/20 text-amber-600 dark:text-amber-400 ring-1 ring-inset ring-amber-500/35 hover:bg-amber-500/30"
            : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"
        }`}
      >
        {locked ? (
          <>
            <Lock className="w-3.5 h-3.5" />
            <span className="text-[10px] font-bold">Unlock</span>
          </>
        ) : (
          <Unlock className="w-3.5 h-3.5" />
        )}
      </button>

      {/* Delete Selected Drawing */}
      <button
        type="button"
        disabled={locked}
        onClick={onDelete}
        title={locked ? "Unlock to Delete" : "Delete Selected Drawing"}
        className={`p-1 rounded-md text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer ${editDisabledClass}`}
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
