import { useState, useMemo, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  Hexagon,
  Box,
  Layers,
  Rocket,
  Zap,
  Globe,
  Shield,
  Lock,
  Key,
  Cpu,
  Database,
  Server,
  Cloud,
  Code2,
  Terminal,
  GitBranch,
  GitPullRequest,
  Workflow,
  Activity,
  BarChart3,
  LineChart,
  PieChart,
  Gauge,
  Compass,
  Map,
  Flag,
  Target,
  Star,
  Heart,
  Flame,
  Sparkles,
  Sun,
  Moon,
  Palette,
  Brush,
  Camera,
  Image,
  Video,
  Music,
  Headphones,
  Mic,
  Bell,
  Mail,
  MessageSquare,
  Users,
  UserCheck,
  Briefcase,
  Building2,
  ShoppingBag,
  CreditCard,
  Wallet,
  Coins,
  Package,
  Truck,
  Calendar,
  Clock,
  Timer,
  CheckCircle2,
  Award,
  Trophy,
  Lightbulb,
  BookOpen,
  FileText,
  FolderKanban,
  Wrench,
  Settings,
  Search,
  Plug,
  Radio,
  Wifi,
  Smartphone,
  Laptop,
  Monitor,
  Bot,
  Brain,
  Bug,
  TestTube2,
  Anchor,
  Leaf,
  Mountain,
  Plane,
  Car,
  Home,
} from "lucide-react";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { ColorWell } from "@/components/base/color-picker/color-picker";
import { MENU_POPOVER_SURFACE } from "@/components/base/dropdown/menu-styles";
import { cx } from "@/utils/cx";
import { playUiSound } from "@/lib/sound";

export const DEFAULT_PROJECT_ICON = "Hexagon";
export const DEFAULT_PROJECT_COLOR = "#e95454";

export const PROJECT_ICON_COLORS = [
  { id: "slate", label: "Slate", value: "#8a8f98" },
  { id: "red", label: "Coral", value: "#e95454" },
  { id: "orange", label: "Orange", value: "#f97316" },
  { id: "amber", label: "Amber", value: "#eab308" },
  { id: "green", label: "Green", value: "#22c55e" },
  { id: "teal", label: "Teal", value: "#14b8a6" },
  { id: "blue", label: "Blue", value: "#3b82f6" },
  { id: "indigo", label: "Indigo", value: "#6366f1" },
  { id: "purple", label: "Purple", value: "#a855f7" },
  { id: "pink", label: "Pink", value: "#ec4899" },
];

export const PROJECT_ICON_MAP = {
  Hexagon,
  Box,
  Layers,
  Rocket,
  Zap,
  Globe,
  Shield,
  Lock,
  Key,
  Cpu,
  Database,
  Server,
  Cloud,
  Code2,
  Terminal,
  GitBranch,
  GitPullRequest,
  Workflow,
  Activity,
  BarChart3,
  LineChart,
  PieChart,
  Gauge,
  Compass,
  Map,
  Flag,
  Target,
  Star,
  Heart,
  Flame,
  Sparkles,
  Sun,
  Moon,
  Palette,
  Brush,
  Camera,
  Image,
  Video,
  Music,
  Headphones,
  Mic,
  Bell,
  Mail,
  MessageSquare,
  Users,
  UserCheck,
  Briefcase,
  Building2,
  ShoppingBag,
  CreditCard,
  Wallet,
  Coins,
  Package,
  Truck,
  Calendar,
  Clock,
  Timer,
  CheckCircle2,
  Award,
  Trophy,
  Lightbulb,
  BookOpen,
  FileText,
  FolderKanban,
  Wrench,
  Settings,
  Search,
  Plug,
  Radio,
  Wifi,
  Smartphone,
  Laptop,
  Monitor,
  Bot,
  Brain,
  Bug,
  TestTube2,
  Anchor,
  Leaf,
  Mountain,
  Plane,
  Car,
  Home,
};

const ICON_CATEGORIES = [
  {
    label: "Product & Core",
    icons: [
      "Hexagon",
      "Box",
      "Layers",
      "FolderKanban",
      "Rocket",
      "Zap",
      "Target",
      "Flag",
      "Compass",
      "Star",
      "Sparkles",
      "Flame",
      "Award",
      "Trophy",
      "Lightbulb",
      "CheckCircle2",
    ],
  },
  {
    label: "Engineering & Infra",
    icons: [
      "Cpu",
      "Database",
      "Server",
      "Cloud",
      "Code2",
      "Terminal",
      "GitBranch",
      "GitPullRequest",
      "Workflow",
      "Shield",
      "Lock",
      "Key",
      "Bug",
      "TestTube2",
      "Bot",
      "Brain",
      "Plug",
      "Wrench",
      "Settings",
      "Radio",
      "Wifi",
    ],
  },
  {
    label: "Analytics & Business",
    icons: [
      "Activity",
      "BarChart3",
      "LineChart",
      "PieChart",
      "Gauge",
      "Briefcase",
      "Building2",
      "ShoppingBag",
      "CreditCard",
      "Wallet",
      "Coins",
      "Package",
      "Truck",
      "Users",
      "UserCheck",
      "Calendar",
      "Clock",
      "Timer",
    ],
  },
  {
    label: "Design, Media & Other",
    icons: [
      "Palette",
      "Brush",
      "Camera",
      "Image",
      "Video",
      "Music",
      "Headphones",
      "Mic",
      "Bell",
      "Mail",
      "MessageSquare",
      "BookOpen",
      "FileText",
      "Globe",
      "Map",
      "Sun",
      "Moon",
      "Heart",
      "Smartphone",
      "Laptop",
      "Monitor",
      "Anchor",
      "Leaf",
      "Mountain",
      "Plane",
      "Car",
      "Home",
      "Search",
    ],
  },
];

const EMOJI_CATEGORY_LABELS = {
  people: "Smileys & People",
  nature: "Animals & Nature",
  foods: "Food & Drink",
  activity: "Activity",
  places: "Travel & Places",
  objects: "Objects",
  symbols: "Symbols",
  flags: "Flags",
};

const APPLE_EMOJI_FONT =
  '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';

let cachedEmojiDataset = null;
async function loadFullEmojiDataset() {
  if (cachedEmojiDataset) return cachedEmojiDataset;
  const mod = await import("@emoji-mart/data");
  const raw = mod.default || mod;
  const emojisById = raw.emojis || {};
  const categories = (raw.categories || []).map((cat) => ({
    id: cat.id,
    label: EMOJI_CATEGORY_LABELS[cat.id] || cat.id,
    items: (cat.emojis || [])
      .map((emojiId) => {
        const entry = emojisById[emojiId];
        const native = entry?.skins?.[0]?.native;
        if (!native) return null;
        return {
          id: emojiId,
          native,
          name: entry.name || emojiId,
          search: `${emojiId} ${entry.name || ""} ${(entry.keywords || []).join(" ")}`.toLowerCase(),
        };
      })
      .filter(Boolean),
  }));
  cachedEmojiDataset = categories;
  return categories;
}

export function isEmojiIcon(icon) {
  if (!icon || typeof icon !== "string") return false;
  return !PROJECT_ICON_MAP[icon] && /[\p{Extended_Pictographic}]/u.test(icon);
}

/**
 * Renders a project's icon (Lucide figure or Emoji) in its chosen color.
 */
export function ProjectIconBadge({
  icon,
  color,
  size = "sm",
  tile = false,
  className,
}) {
  const resolvedColor = color || DEFAULT_PROJECT_COLOR;
  const emoji = isEmojiIcon(icon);
  const IconComp = (!emoji && icon && PROJECT_ICON_MAP[icon]) || Hexagon;

  const iconPx = size === "lg" ? 22 : size === "md" ? 16 : 14;
  const emojiClass = size === "lg" ? "text-[22px] leading-none" : size === "md" ? "text-[14px] leading-none" : "text-[12.5px] leading-none";

  const glyph = emoji ? (
    <span className={cx("select-none", emojiClass)}>{icon}</span>
  ) : (
    <IconComp
      size={iconPx}
      strokeWidth={size === "lg" ? 2.2 : 1.9}
      style={{ color: resolvedColor }}
      className="shrink-0"
    />
  );

  if (!tile) {
    return (
      <span
        className={cx(
          "inline-flex items-center justify-center shrink-0",
          size === "lg" ? "size-11" : size === "md" ? "size-5" : "size-4",
          className,
        )}
      >
        {glyph}
      </span>
    );
  }

  return (
    <span
      style={{
        backgroundColor: `color-mix(in oklab, ${resolvedColor} 12%, transparent)`,
        borderColor: `color-mix(in oklab, ${resolvedColor} 28%, transparent)`,
        color: resolvedColor,
      }}
      className={cx(
        "inline-flex items-center justify-center rounded-xl border shadow-xs shrink-0 transition-transform",
        size === "lg" ? "size-11" : size === "md" ? "size-7 rounded-lg" : "size-5 rounded-md",
        className,
      )}
    >
      {glyph}
    </span>
  );
}

/**
 * Linear-inspired Project Icon & Color Picker popover built with BoardUI primitives.
 */
export function ProjectIconPicker({
  icon,
  color,
  onChange,
  children,
  align = "start",
  className,
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState(() => (isEmojiIcon(icon) ? "emojis" : "icons"));
  const [search, setSearch] = useState("");
  const [emojiCategories, setEmojiCategories] = useState(() => cachedEmojiDataset || []);
  const [loadingEmojis, setLoadingEmojis] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  useEffect(() => {
    if (!open || tab !== "emojis" || emojiCategories.length > 0) return;
    let cancelled = false;
    setLoadingEmojis(true);
    loadFullEmojiDataset()
      .then((cats) => {
        if (!cancelled) setEmojiCategories(cats);
      })
      .finally(() => {
        if (!cancelled) setLoadingEmojis(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, tab, emojiCategories.length]);

  const resolvedColor = color || DEFAULT_PROJECT_COLOR;

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popWidth = 316;
    const popHeight = 384;
    let left = align === "end" ? rect.right - popWidth : rect.left;
    let top = rect.bottom + 8;

    if (left + popWidth > window.innerWidth - 12) {
      left = Math.max(12, window.innerWidth - popWidth - 12);
    }
    if (left < 12) left = 12;
    if (top + popHeight > window.innerHeight - 12 && rect.top > popHeight + 12) {
      top = rect.top - popHeight - 8;
    }
    setCoords({ top, left });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const handleOutside = (e) => {
      if (
        popoverRef.current?.contains(e.target) ||
        triggerRef.current?.contains(e.target) ||
        e.target?.closest?.('[role="dialog"]')
      ) {
        return;
      }
      setOpen(false);
    };
    const handleKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    const handleScroll = () => updatePosition();
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleScroll);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleScroll);
    };
  }, [open]);

  const filteredIconCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ICON_CATEGORIES;
    return ICON_CATEGORIES.map((cat) => ({
      ...cat,
      icons: cat.icons.filter((name) => name.toLowerCase().includes(q)),
    })).filter((cat) => cat.icons.length > 0);
  }, [search]);

  const filteredEmojiCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return emojiCategories;
    return emojiCategories
      .map((cat) => ({
        ...cat,
        items: cat.items.filter((em) => em.search.includes(q)),
      }))
      .filter((cat) => cat.items.length > 0);
  }, [search, emojiCategories]);

  const handleSelectIcon = (nextIcon) => {
    playUiSound("select");
    onChange?.({ icon: nextIcon, icon_color: resolvedColor });
    setOpen(false);
  };

  const handleSelectColor = (nextColor) => {
    playUiSound("tap");
    onChange?.({ icon: icon || DEFAULT_PROJECT_ICON, icon_color: nextColor });
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          playUiSound("open");
          setOpen((prev) => !prev);
        }}
        title="Change project icon & color"
        aria-label="Change project icon & color"
        className={cx(
          "inline-flex items-center justify-center rounded-xl transition-transform hover:scale-105 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
          className,
        )}
      >
        {children}
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            onClick={(e) => e.stopPropagation()}
            style={{ top: coords.top, left: coords.left }}
            className={cx(
              MENU_POPOVER_SURFACE,
              "fixed z-[200] w-[316px] p-3 flex flex-col gap-3 overflow-hidden",
            )}
          >
            {/* Tabs: Icons | Emojis */}
            <SegmentedControl
              aria-label="Icon picker mode"
              selectedKeys={[tab]}
              onSelectionChange={(keys) => {
                const next = Array.from(keys)[0];
                if (next) setTab(String(next));
              }}
              className="w-full flex"
            >
              <SegmentedControlItem id="icons" className="flex-1 text-caption-1-medium">
                Icons
              </SegmentedControlItem>
              <SegmentedControlItem id="emojis" className="flex-1 text-caption-1-medium">
                Emojis
              </SegmentedControlItem>
            </SegmentedControl>

            {/* Color Swatches Row (shown in Icons tab) */}
            {tab === "icons" && (
              <div className="flex items-center justify-between gap-2 px-1 py-1">
                {PROJECT_ICON_COLORS.map((swatch) => {
                  const isActive =
                    resolvedColor.toLowerCase() === swatch.value.toLowerCase();
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      title={swatch.label}
                      onClick={() => handleSelectColor(swatch.value)}
                      className={cx(
                        "size-[18px] shrink-0 rounded-full flex items-center justify-center cursor-pointer transition-transform hover:scale-110 outline-none",
                      )}
                      style={{
                        backgroundColor: swatch.value,
                        boxShadow: isActive
                          ? `0 0 0 2px var(--color-background-primary-default), 0 0 0 3.5px ${swatch.value}`
                          : "none",
                      }}
                    >
                      {isActive && (
                        <span className="size-1.5 rounded-full bg-white shadow-2xs" />
                      )}
                    </button>
                  );
                })}
                <ColorWell
                  aria-label="Custom project icon color"
                  value={resolvedColor}
                  onChange={(c) => handleSelectColor(c.toString("hex"))}
                  swatches={PROJECT_ICON_COLORS.map((s) => s.value)}
                  placement="bottom end"
                  wellClassName="size-[18px] ring-1 ring-border-button-default"
                />
              </div>
            )}

            {/* Search Input */}
            <div className="flex items-center gap-2 rounded-lg border border-border-button-default bg-background-secondary-default px-2.5 py-1.5">
              <Search size={13} className="text-foreground-icon-tertiary shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tab === "icons" ? "Search icons..." : "Search emoji..."}
                className="w-full bg-transparent text-caption-1-medium text-text-primary placeholder:text-text-placeholder outline-none"
              />
            </div>

            {/* Grid */}
            <div className="max-h-[220px] overflow-y-auto custom-scrollbar flex flex-col gap-3 pr-0.5">
              {tab === "icons" ? (
                filteredIconCategories.length === 0 ? (
                  <div className="py-6 text-center text-caption-1-medium text-text-tertiary">
                    No icons match "{search}"
                  </div>
                ) : (
                  filteredIconCategories.map((cat) => (
                    <div key={cat.label} className="flex flex-col gap-1.5">
                      <span className="px-1 text-[11px] font-medium text-text-tertiary">
                        {cat.label}
                      </span>
                      <div className="grid grid-cols-7 gap-1">
                        {cat.icons.map((name) => {
                          const IconComp = PROJECT_ICON_MAP[name];
                          const isSelected = (icon || DEFAULT_PROJECT_ICON) === name;
                          return (
                            <button
                              key={name}
                              type="button"
                              title={name}
                              onClick={() => handleSelectIcon(name)}
                              className={cx(
                                "size-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer",
                                isSelected
                                  ? "bg-dropdown-item-hover-background ring-1 ring-border-button-default"
                                  : "hover:bg-dropdown-item-hover-background",
                              )}
                            >
                              <IconComp
                                size={16}
                                strokeWidth={1.85}
                                style={{ color: resolvedColor }}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )
              ) : loadingEmojis ? (
                <div className="py-10 text-center text-caption-1-medium text-text-tertiary">
                  Loading emojis...
                </div>
              ) : filteredEmojiCategories.length === 0 ? (
                <div className="py-6 text-center text-caption-1-medium text-text-tertiary">
                  No emojis match "{search}"
                </div>
              ) : (
                filteredEmojiCategories.map((cat) => (
                  <div key={cat.id} className="flex flex-col gap-1.5">
                    <span className="sticky top-0 z-10 bg-background-primary-default/95 px-1 py-0.5 text-[11px] font-medium text-text-tertiary backdrop-blur-xs">
                      {cat.label}
                    </span>
                    <div className="grid grid-cols-8 gap-0.5">
                      {cat.items.map((em) => {
                        const isSelected = icon === em.native;
                        return (
                          <button
                            key={`${cat.id}-${em.id}`}
                            type="button"
                            title={em.name}
                            onClick={() => handleSelectIcon(em.native)}
                            style={{ fontFamily: APPLE_EMOJI_FONT }}
                            className={cx(
                              "size-8 rounded-lg flex items-center justify-center text-[18px] leading-none transition-colors cursor-pointer",
                              isSelected
                                ? "bg-dropdown-item-hover-background ring-1 ring-border-button-default"
                                : "hover:bg-dropdown-item-hover-background",
                            )}
                          >
                            {em.native}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
