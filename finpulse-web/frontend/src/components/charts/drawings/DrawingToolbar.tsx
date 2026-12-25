import React, { useState, useRef, useEffect } from "react";
import { Check, ChevronUp, Redo2, Undo2, X } from "lucide-react";
import type { DrawingToolId } from "./chartDrawings";

interface ToolOption {
  id: DrawingToolId;
  label: string;
}

interface ToolGroup {
  id: string;
  defaultTool: DrawingToolId;
  label: string;
  items?: ToolOption[];
}

const CURSOR_GROUP: ToolGroup = {
  id: "cursor",
  defaultTool: "cursor",
  label: "Crosshair (Esc)",
};

const DRAWING_GROUPS: ToolGroup[] = [
  {
    id: "lines",
    defaultTool: "trendline",
    label: "Trend Line Tools",
    items: [
      { id: "trendline", label: "Trend Line" },
      { id: "hline", label: "Horizontal Line" },
      { id: "ray", label: "Ray" },
      { id: "channel", label: "Channel" },
    ],
  },
  {
    id: "fib",
    defaultTool: "fib",
    label: "Fib Retracement",
  },
  {
    id: "rect",
    defaultTool: "rect",
    label: "Rectangle / Zones",
  },
  {
    id: "positions",
    defaultTool: "longPos",
    label: "Long / Short & Range",
    items: [
      { id: "longPos", label: "Long Position" },
      { id: "shortPos", label: "Short Position" },
      { id: "priceRange", label: "Price Range" },
    ],
  },
  {
    id: "text",
    defaultTool: "text",
    label: "Text Annotation",
  },
  {
    id: "ruler",
    defaultTool: "ruler",
    label: "Ruler (Measure)",
  },
];

const ALL_TOOL_GROUPS = [CURSOR_GROUP, ...DRAWING_GROUPS];

function ToolSvgIcon({ tool }: { tool: DrawingToolId }) {
  const cls = "w-[17px] h-[17px] lg:w-[19px] lg:h-[19px]";
  switch (tool) {
    case "cursor":
      return (
        <svg viewBox="0 0 20 20" className={cls} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round">
          <path d="M10 3.2v4.1M10 12.7v4.1M3.2 10h4.1M12.7 10h4.1" />
          <circle cx="10" cy="10" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "trendline":
      return (
        <svg viewBox="0 0 20 20" className={cls} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round">
          <line x1="5" y1="15" x2="15" y2="5" />
          <circle cx="4.5" cy="15.5" r="1.4" fill="currentColor" />
          <circle cx="15.5" cy="4.5" r="1.4" fill="currentColor" />
        </svg>
      );
    case "ray":
      return (
        <svg viewBox="0 0 20 20" className={cls} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <line x1="4.5" y1="15.5" x2="15.8" y2="4.2" />
          <circle cx="4.5" cy="15.5" r="1.4" fill="currentColor" />
          <polyline points="11.5,4.2 15.8,4.2 15.8,8.5" />
        </svg>
      );
    case "hline":
      return (
        <svg viewBox="0 0 20 20" className={cls} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round">
          <line x1="3.2" y1="10" x2="16.8" y2="10" />
          <circle cx="10" cy="10" r="1.6" fill="currentColor" />
        </svg>
      );
    case "channel":
      return (
        <svg viewBox="0 0 20 20" className={cls} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round">
          <line x1="4" y1="12" x2="15" y2="4" />
          <line x1="5" y1="16" x2="16" y2="8" />
          <line x1="4.5" y1="14" x2="15.5" y2="6" strokeDasharray="2 2" strokeOpacity="0.55" />
        </svg>
      );
    case "fib":
      return (
        <svg viewBox="0 0 20 20" className={cls} fill="none" stroke="currentColor" strokeWidth={1.45} strokeLinecap="round">
          <line x1="3.5" y1="4.5" x2="16.5" y2="4.5" />
          <line x1="3.5" y1="8.2" x2="16.5" y2="8.2" strokeOpacity="0.7" />
          <line x1="3.5" y1="11.8" x2="16.5" y2="11.8" strokeOpacity="0.7" />
          <line x1="3.5" y1="15.5" x2="16.5" y2="15.5" />
          <circle cx="14" cy="4.5" r="1.25" fill="currentColor" />
          <circle cx="6" cy="15.5" r="1.25" fill="currentColor" />
        </svg>
      );
    case "rect":
      return (
        <svg viewBox="0 0 20 20" className={cls} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="5" width="12" height="10" rx="1" />
          <line x1="4.5" y1="10" x2="15.5" y2="10" strokeDasharray="2 2" strokeOpacity="0.55" />
          <circle cx="4" cy="5" r="1.2" fill="currentColor" />
          <circle cx="16" cy="15" r="1.2" fill="currentColor" />
        </svg>
      );
    case "longPos":
      return (
        <svg viewBox="0 0 20 20" className={cls} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <line x1="3.5" y1="11.5" x2="16.5" y2="11.5" />
          <line x1="3.5" y1="5" x2="16.5" y2="5" strokeOpacity="0.65" />
          <line x1="3.5" y1="15.5" x2="16.5" y2="15.5" strokeOpacity="0.65" />
          <path d="M10 10V6.6M8.2 8.2L10 6.4l1.8 1.8" />
          <circle cx="3.8" cy="11.5" r="1.25" fill="currentColor" />
        </svg>
      );
    case "shortPos":
      return (
        <svg viewBox="0 0 20 20" className={cls} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <line x1="3.5" y1="8.5" x2="16.5" y2="8.5" />
          <line x1="3.5" y1="4.5" x2="16.5" y2="4.5" strokeOpacity="0.65" />
          <line x1="3.5" y1="15" x2="16.5" y2="15" strokeOpacity="0.65" />
          <path d="M10 10v3.4M8.2 11.8l1.8 1.8 1.8-1.8" />
          <circle cx="3.8" cy="8.5" r="1.25" fill="currentColor" />
        </svg>
      );
    case "priceRange":
      return (
        <svg viewBox="0 0 20 20" className={cls} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <line x1="4" y1="4.5" x2="16" y2="4.5" />
          <line x1="4" y1="15.5" x2="16" y2="15.5" />
          <path d="M10 6.5v7M8 8.4L10 6.4l2 2M8 11.6l2 2 2-2" />
        </svg>
      );
    case "text":
      return (
        <svg viewBox="0 0 20 20" className={cls} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round">
          <path d="M5 4.8h10M10 4.8v10.4M7.8 15.2h4.4" />
        </svg>
      );
    case "ruler":
      return (
        <svg viewBox="0 0 20 20" className={cls} fill="none" stroke="currentColor" strokeWidth={1.45} strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.6 13.6L13.6 3.6l2.8 2.8-10 10-2.8-2.8z" />
          <path d="M6.4 10.8l1.4 1.4M8.8 8.4l1.4 1.4M11.2 6l1.4 1.4" />
        </svg>
      );
    default:
      return null;
  }
}

function SubmenuCornerWedge() {
  return (
    <svg viewBox="0 0 6 6" className="w-[5px] h-[5px] lg:w-[6px] lg:h-[6px]" fill="currentColor" aria-hidden="true">
      <polygon points="6,1 6,6 1,6" />
    </svg>
  );
}

function MagnetIcon() {
  return (
    <svg viewBox="0 0 20 20" className="w-[17px] h-[17px] lg:w-[19px] lg:h-[19px]" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 4.2v5a4 4 0 008 0v-5" />
      <path d="M5 4.2h2.4M12.6 4.2H15M5.5 7.2h2M12.5 7.2h2" />
    </svg>
  );
}

function StayInModeIcon() {
  return (
    <svg viewBox="0 0 20 20" className="w-[17px] h-[17px] lg:w-[19px] lg:h-[19px]" fill="none" stroke="currentColor" strokeWidth={1.45} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12.2 3.6l2.4 2.4-7.2 7.2-2.8.5.5-2.8z" />
      <rect x="11.5" y="12.2" width="4.8" height="4" rx="0.8" />
      <path d="M12.7 12.2V11a1.2 1.2 0 012.4 0v1.2" />
    </svg>
  );
}

function LockIcon({ locked }: { locked: boolean }) {
  return (
    <svg viewBox="0 0 20 20" className="w-[17px] h-[17px] lg:w-[19px] lg:h-[19px]" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <rect x="5.2" y="9" width="9.6" height="7.2" rx="1.4" />
      {locked ? <path d="M7.6 9V6.5a2.4 2.4 0 014.8 0V9" /> : <path d="M7.6 9V6.5a2.4 2.4 0 014.6-.9" />}
    </svg>
  );
}

function EyeIcon({ hidden }: { hidden: boolean }) {
  return (
    <svg viewBox="0 0 20 20" className="w-[17px] h-[17px] lg:w-[19px] lg:h-[19px]" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.6 10s2.9-4.8 7.4-4.8S17.4 10 17.4 10s-2.9 4.8-7.4 4.8S2.6 10 2.6 10z" />
      <circle cx="10" cy="10" r="2.1" />
      {hidden && <line x1="3.6" y1="16.4" x2="16.4" y2="3.6" />}
    </svg>
  );
}

interface DrawingToolbarProps {
  activeTool: DrawingToolId;
  onSelectTool: (tool: DrawingToolId) => void;
  magnetEnabled: boolean;
  onToggleMagnet: () => void;
  stayInDrawingMode: boolean;
  onToggleStayInMode: () => void;
  allLocked: boolean;
  onToggleLockAll: () => void;
  allHidden: boolean;
  onToggleHideAll: () => void;
  canUndo: boolean;
  onUndo: () => void;
  canRedo: boolean;
  onRedo: () => void;
  mobileOpen?: boolean;
  onCloseMobileBar?: () => void;
}

export const DrawingToolbar: React.FC<DrawingToolbarProps> = ({
  activeTool,
  onSelectTool,
  magnetEnabled,
  onToggleMagnet,
  stayInDrawingMode,
  onToggleStayInMode,
  allLocked,
  onToggleLockAll,
  allHidden,
  onToggleHideAll,
  canUndo,
  onUndo,
  canRedo,
  onRedo,
  mobileOpen = true,
  onCloseMobileBar,
}) => {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [groupLastTool, setGroupLastTool] = useState<Record<string, DrawingToolId>>({});
  const toolbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: Event) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenuId(null);
      }
    };
    document.addEventListener("pointerdown", close);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const getGroupDisplayTool = (group: ToolGroup): DrawingToolId => {
    return groupLastTool[group.id] || group.defaultTool;
  };

  const handleDesktopGroupClick = (group: ToolGroup) => {
    const tool = getGroupDisplayTool(group);
    onSelectTool(tool === "ruler" && activeTool === "ruler" ? "cursor" : tool);
    setOpenMenuId(null);
  };

  const handleMobileGroupClick = (group: ToolGroup, isActive: boolean, hasSubmenu: boolean) => {
    const tool = getGroupDisplayTool(group);
    if (hasSubmenu) {
      if (isActive) {
        setOpenMenuId((prev) => (prev === group.id ? null : group.id));
      } else {
        onSelectTool(tool);
        setOpenMenuId(group.id);
      }
      return;
    }
    onSelectTool(tool === "ruler" && activeTool === "ruler" ? "cursor" : tool);
    setOpenMenuId(null);
  };

  const handleSubToolSelect = (groupId: string, tool: DrawingToolId) => {
    setGroupLastTool((prev) => ({ ...prev, [groupId]: tool }));
    onSelectTool(tool);
    setOpenMenuId(null);
  };

  const desktopBtnClass =
    "relative group w-[32px] h-[29px] lg:w-[36px] lg:h-[31px] rounded-lg flex items-center justify-center transition-all duration-150 cursor-pointer shrink-0";
  const mobileBtnClass =
    "relative w-9 h-9 rounded-lg flex items-center justify-center transition-all duration-150 cursor-pointer shrink-0 active:scale-95";
  const mobileUtilBtnClass =
    "relative h-8 px-2.5 rounded-lg flex items-center justify-center gap-1 transition-all duration-150 cursor-pointer shrink-0 active:scale-95";

  const activeMobileGroup = openMenuId ? ALL_TOOL_GROUPS.find((g) => g.id === openMenuId) : null;

  const renderDesktopGroup = (group: ToolGroup) => {
    const displayTool = getGroupDisplayTool(group);
    const isActive =
      group.items?.some((it) => it.id === activeTool) ?? activeTool === group.defaultTool;
    const hasSubmenu = Boolean(group.items && group.items.length > 1);

    return (
      <div key={group.id} className="relative flex items-center">
        <button
          type="button"
          onClick={() => handleDesktopGroupClick(group)}
          onContextMenu={
            hasSubmenu
              ? (e) => {
                  e.preventDefault();
                  setOpenMenuId((prev) => (prev === group.id ? null : group.id));
                }
              : undefined
          }
          title={group.items?.find((i) => i.id === displayTool)?.label || group.label}
          className={`${desktopBtnClass} ${
            isActive
              ? "bg-blue-600/15 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 ring-1 ring-inset ring-blue-500/25"
              : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.07] hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <ToolSvgIcon tool={displayTool} />
        </button>

        {hasSubmenu && (
          <button
            type="button"
            aria-label={`${group.label} options`}
            onClick={(e) => {
              e.stopPropagation();
              setOpenMenuId((prev) => (prev === group.id ? null : group.id));
            }}
            className="absolute right-[1px] bottom-[1px] w-2.5 h-2.5 flex items-end justify-end p-[1px] text-slate-400 dark:text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            title={`More ${group.label}`}
          >
            <SubmenuCornerWedge />
          </button>
        )}

        {hasSubmenu && openMenuId === group.id && (
          <div className="absolute left-full top-0 ml-2 w-48 lg:w-52 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-white/95 dark:bg-[#141414]/95 backdrop-blur-md shadow-2xl p-1.5 z-50">
            <div className="px-2.5 py-1 text-[9px] lg:text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 border-b border-slate-100 dark:border-[#242424] mb-1">
              {group.label}
            </div>
            {group.items!.map((item) => {
              const selected = activeTool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSubToolSelect(group.id, item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 lg:py-2 rounded-lg text-xs lg:text-[13px] font-medium text-left transition-colors cursor-pointer ${
                    selected
                      ? "bg-blue-600/15 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 font-semibold"
                      : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <ToolSvgIcon tool={item.id} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      ref={toolbarRef}
      aria-label="Chart drawing tools"
      className={`relative z-30 select-none shrink-0 ${
        mobileOpen ? "flex flex-col md:flex-row" : "hidden md:flex md:flex-row"
      }`}
    >
      {/* MOBILE / COMPACT TOP TWO-ROW BAR (< md): zero offscreen scrolling */}
      {mobileOpen && (
        <div className="relative flex md:hidden flex-col border-b border-slate-200/80 dark:border-white/[0.07] bg-slate-50/95 dark:bg-[#111111] rounded-t-xl">
          {/* Row 1: Primary Drawing Tools */}
          <div className="flex items-center justify-between gap-1 px-2 pt-1.5 pb-1">
            <div className="flex items-center justify-between flex-1 min-w-0 max-w-md">
              {ALL_TOOL_GROUPS.map((group) => {
                const displayTool = getGroupDisplayTool(group);
                const isActive =
                  group.items?.some((it) => it.id === activeTool) ?? activeTool === group.defaultTool;
                const hasSubmenu = Boolean(group.items && group.items.length > 1);

                return (
                  <button
                    key={group.id}
                    type="button"
                    onClick={() => handleMobileGroupClick(group, isActive, hasSubmenu)}
                    title={group.items?.find((i) => i.id === displayTool)?.label || group.label}
                    aria-label={group.items?.find((i) => i.id === displayTool)?.label || group.label}
                    className={`${mobileBtnClass} ${
                      isActive
                        ? "bg-blue-600/15 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 ring-1 ring-inset ring-blue-500/30"
                        : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.07] hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <ToolSvgIcon tool={displayTool} />
                    {hasSubmenu && (
                      <span className="absolute right-[3px] bottom-[3px] text-slate-400 dark:text-slate-500">
                        <SubmenuCornerWedge />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {onCloseMobileBar && (
              <button
                type="button"
                onClick={() => {
                  setOpenMenuId(null);
                  onCloseMobileBar();
                }}
                title="Collapse Drawing Bar"
                aria-label="Collapse Drawing Bar"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.07] shrink-0 border-l border-slate-200/80 dark:border-white/[0.08] ml-1 pl-1.5 cursor-pointer"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Row 2: Modes & History (Always Visible) */}
          <div className="flex items-center justify-between gap-2 px-2 pb-1.5 pt-1 border-t border-slate-200/60 dark:border-white/[0.05]">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onToggleMagnet}
                title={magnetEnabled ? "Magnet Mode ON (OHLC Snap)" : "Magnet Mode OFF"}
                aria-label={magnetEnabled ? "Magnet Mode ON" : "Magnet Mode OFF"}
                className={`${mobileUtilBtnClass} ${
                  magnetEnabled
                    ? "bg-sky-500/15 text-sky-600 dark:bg-sky-400/20 dark:text-sky-400 ring-1 ring-inset ring-sky-500/25"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.07]"
                }`}
              >
                <MagnetIcon />
              </button>

              <button
                type="button"
                onClick={onToggleStayInMode}
                title={stayInDrawingMode ? "Stay in Drawing Mode: ON" : "Stay in Drawing Mode: OFF"}
                aria-label={stayInDrawingMode ? "Stay in Drawing Mode ON" : "Stay in Drawing Mode OFF"}
                className={`${mobileUtilBtnClass} ${
                  stayInDrawingMode
                    ? "bg-blue-600/15 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 ring-1 ring-inset ring-blue-500/25"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.07]"
                }`}
              >
                <StayInModeIcon />
              </button>

              <button
                type="button"
                onClick={onToggleLockAll}
                title={allLocked ? "Unlock All Drawings" : "Lock All Drawings"}
                aria-label={allLocked ? "Unlock All Drawings" : "Lock All Drawings"}
                className={`${mobileUtilBtnClass} ${
                  allLocked
                    ? "bg-amber-500/15 text-amber-600 dark:bg-amber-400/20 dark:text-amber-400 ring-1 ring-inset ring-amber-500/25"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.07]"
                }`}
              >
                <LockIcon locked={allLocked} />
              </button>

              <button
                type="button"
                onClick={onToggleHideAll}
                title={allHidden ? "Show All Drawings" : "Hide All Drawings"}
                aria-label={allHidden ? "Show All Drawings" : "Hide All Drawings"}
                className={`${mobileUtilBtnClass} ${
                  allHidden
                    ? "bg-rose-500/15 text-rose-600 dark:bg-rose-400/20 dark:text-rose-400 ring-1 ring-inset ring-rose-500/25"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.07]"
                }`}
              >
                <EyeIcon hidden={allHidden} />
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={!canUndo}
                onClick={onUndo}
                title="Undo Last Drawing (Ctrl+Z)"
                aria-label="Undo Drawing"
                className={`${mobileUtilBtnClass} ${
                  canUndo
                    ? "text-slate-600 dark:text-slate-300 bg-white/80 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.07] hover:bg-slate-200/70"
                    : "text-slate-300 dark:text-neutral-700 cursor-not-allowed"
                }`}
              >
                <Undo2 className="w-[15px] h-[15px]" />
              </button>

              <button
                type="button"
                disabled={!canRedo}
                onClick={onRedo}
                title="Redo Drawing (Ctrl+Y)"
                aria-label="Redo Drawing"
                className={`${mobileUtilBtnClass} ${
                  canRedo
                    ? "text-slate-600 dark:text-slate-300 bg-white/80 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.07] hover:bg-slate-200/70"
                    : "text-slate-300 dark:text-neutral-700 cursor-not-allowed"
                }`}
              >
                <Redo2 className="w-[15px] h-[15px]" />
              </button>
            </div>
          </div>

          {/* Floating Mobile Subtool Picker (no layout jump on chart canvas) */}
          {activeMobileGroup?.items && (
            <div className="absolute top-full left-0 right-0 z-40 mt-1 mx-1.5 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-white/95 dark:bg-[#141414]/95 backdrop-blur-md shadow-2xl p-2 flex flex-wrap items-center gap-1.5">
              <div className="w-full flex items-center justify-between px-1 pb-1 border-b border-slate-100 dark:border-[#242424]">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {activeMobileGroup.label}
                </span>
                <button
                  type="button"
                  onClick={() => setOpenMenuId(null)}
                  aria-label="Close tool variants"
                  className="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {activeMobileGroup.items.map((item) => {
                const selected = activeTool === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSubToolSelect(activeMobileGroup.id, item.id)}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      selected
                        ? "bg-blue-600/15 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 font-semibold ring-1 ring-inset ring-blue-500/25"
                        : "text-slate-700 dark:text-slate-300 bg-slate-100/80 dark:bg-white/[0.04] hover:bg-slate-200/70 dark:hover:bg-white/[0.08]"
                    }`}
                  >
                    <ToolSvgIcon tool={item.id} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* DESKTOP DOCKED LEFT VERTICAL RAIL (>= md) */}
      <div className="hidden md:flex flex-col items-center w-[44px] lg:w-[48px] h-full py-1.5 lg:py-2 border-r border-slate-200/80 dark:border-white/[0.07] bg-slate-50/90 dark:bg-[#111111] rounded-l-xl">
        {/* Crosshair */}
        <div className="flex flex-col items-center">
          {renderDesktopGroup(CURSOR_GROUP)}
        </div>

        <div className="w-5 lg:w-6 h-px bg-slate-200/80 dark:bg-white/[0.08] my-1 lg:my-1.5 shrink-0" />

        {/* Primary Drawing Tools */}
        <div className="flex flex-col items-center gap-[3px] lg:gap-1">
          {DRAWING_GROUPS.map((group) => renderDesktopGroup(group))}
        </div>

        <div className="w-5 lg:w-6 h-px bg-slate-200/80 dark:bg-white/[0.08] my-1 lg:my-1.5 shrink-0" />

        {/* Mode Toggles */}
        <div className="flex flex-col items-center gap-[3px] lg:gap-1">
          <button
            type="button"
            onClick={onToggleMagnet}
            title={magnetEnabled ? "Magnet Mode ON (OHLC Snap)" : "Magnet Mode OFF"}
            className={`${desktopBtnClass} ${
              magnetEnabled
                ? "bg-sky-500/15 text-sky-600 dark:bg-sky-400/20 dark:text-sky-400 ring-1 ring-inset ring-sky-500/25"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.07] hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <MagnetIcon />
          </button>

          <button
            type="button"
            onClick={onToggleStayInMode}
            title={stayInDrawingMode ? "Stay in Drawing Mode: ON" : "Stay in Drawing Mode: OFF"}
            className={`${desktopBtnClass} ${
              stayInDrawingMode
                ? "bg-blue-600/15 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 ring-1 ring-inset ring-blue-500/25"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.07] hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <StayInModeIcon />
          </button>

          <button
            type="button"
            onClick={onToggleLockAll}
            title={allLocked ? "Unlock All Drawings" : "Lock All Drawings"}
            className={`${desktopBtnClass} ${
              allLocked
                ? "bg-amber-500/15 text-amber-600 dark:bg-amber-400/20 dark:text-amber-400 ring-1 ring-inset ring-amber-500/25"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.07] hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <LockIcon locked={allLocked} />
          </button>

          <button
            type="button"
            onClick={onToggleHideAll}
            title={allHidden ? "Show All Drawings" : "Hide All Drawings"}
            className={`${desktopBtnClass} ${
              allHidden
                ? "bg-rose-500/15 text-rose-600 dark:bg-rose-400/20 dark:text-rose-400 ring-1 ring-inset ring-rose-500/25"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.07] hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <EyeIcon hidden={allHidden} />
          </button>
        </div>

        {/* Bottom Undo & Redo anchored cleanly */}
        <div className="mt-auto pt-1 flex flex-col items-center gap-[3px] lg:gap-1">
          <div className="w-5 lg:w-6 h-px bg-slate-200/80 dark:bg-white/[0.08] my-0.5 lg:my-1 shrink-0" />
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo (Ctrl+Z)"
            className={`${desktopBtnClass} ${
              canUndo
                ? "text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.07] hover:text-slate-900 dark:hover:text-white"
                : "text-slate-300 dark:text-neutral-700 cursor-not-allowed"
            }`}
          >
            <Undo2 className="w-[15px] h-[15px] lg:w-[17px] lg:h-[17px]" />
          </button>

          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo (Ctrl+Y)"
            className={`${desktopBtnClass} ${
              canRedo
                ? "text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.07] hover:text-slate-900 dark:hover:text-white"
                : "text-slate-300 dark:text-neutral-700 cursor-not-allowed"
            }`}
          >
            <Redo2 className="w-[15px] h-[15px] lg:w-[17px] lg:h-[17px]" />
          </button>
        </div>
      </div>
    </div>
  );
};
