import React from "react";
import {
  Plus,
  Layers,
  Filter,
  Settings2,
  Signal,
  CircleDashed,
  User,
  Tag,
  Activity,
  Calendar,
  Users,
  UserPen,
  Contact,
  Diamond,
  Box,
  Check,
  ChevronRight,
  ChevronDown,
  Feather,
  AlignJustify,
  LayoutGrid,
  AlignLeft,
  Menu,
  RotateCcw,
  X,
} from "lucide-react";
import { Button } from "@/components/base/buttons/button";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import ActionTooltip from "../ActionTooltip";
import { AnimatePresence, motion } from "motion/react";
import { getPriorityIcon } from "../PriorityPicker";
import { PROJECT_STATUS_OPTIONS, getStatusIcon } from "../StatusPicker";
import { HEALTH_OPTIONS, getHealthIcon } from "../HealthPicker";
import {
  AiFilterMenuButton,
  AdvancedFilterMenuItem,
  AiFilterPopover,
} from "../FilterSmartControls";
import { FILTER_PRESETS, parseAiFilterQuery } from "../../lib/filterQueries";
import { isInsideTokenMenu } from "../../lib/tokenInputs";

const makeFilterIconComponent = (renderer, value) => {
  const FilterIcon = () => renderer(value);
  FilterIcon.displayName = `FilterIcon(${value})`;
  return FilterIcon;
};

const PRIORITY_FILTER_ICONS = {
  "No priority": makeFilterIconComponent(getPriorityIcon, "No priority"),
  Urgent: makeFilterIconComponent(getPriorityIcon, "Urgent"),
  High: makeFilterIconComponent(getPriorityIcon, "High"),
  Medium: makeFilterIconComponent(getPriorityIcon, "Medium"),
  Low: makeFilterIconComponent(getPriorityIcon, "Low"),
};

const STATUS_FILTER_ICONS = Object.fromEntries(
  PROJECT_STATUS_OPTIONS.map((opt) => [
    opt.value,
    makeFilterIconComponent(getStatusIcon, opt.value),
  ]),
);

const HEALTH_FILTER_ICONS = Object.fromEntries(
  HEALTH_OPTIONS.map((opt) => [
    opt.value,
    makeFilterIconComponent(getHealthIcon, opt.value),
  ]),
);

export default function ProjectToolbar({
  canManageProjects,
  currentUser,
  setIsCreateModalOpen,
  activeView,
  setActiveView,
  currentViewConfig,
  updateViewSetting,
  toggleProperty,
  resetToDefaults,
  setWorkspaceDefaultConfig,
  viewConfig,
  isNonDefaultDisplay,
  activeFilters,
  setActiveFilters,
  toggleFilter,
  searchQuery,
  setSearchQuery,
  projects,
  isFilterOpen,
  setIsFilterOpen,
  isDisplayOptionsOpen,
  setIsDisplayOptionsOpen,
  filterRef,
  displayOptionsRef,
  activeFilterMenu,
  setActiveFilterMenu,
  activeNestedFilterMenu,
  setActiveNestedFilterMenu,
  filterSearchTerm,
  setFilterSearchTerm,
  labelSearchTerm,
  setLabelSearchTerm,
  setCustomDateCategory,
  setIsCustomDateModalOpen,
}) {
  const [isAiFilterOpen, setIsAiFilterOpen] = React.useState(false);
  const [aiFilterQuery, setAiFilterQuery] = React.useState("");
  const aiFilterRef = React.useRef(null);
  const aiFilterInputRef = React.useRef(null);

  React.useEffect(() => {
    if (!isAiFilterOpen) return;
    const handleOutside = (e) => {
      if (
        aiFilterRef.current &&
        !aiFilterRef.current.contains(e.target) &&
        !isInsideTokenMenu(e.target)
      ) {
        setIsAiFilterOpen(false);
        setAiFilterQuery("");
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [isAiFilterOpen]);

  const activeFilterCount = React.useMemo(() => {
    const arrayCount = Object.entries(activeFilters || {}).reduce(
      (sum, [key, val]) =>
        key !== "advanced" && Array.isArray(val) ? sum + val.length : sum,
      0,
    );
    return (
      arrayCount +
      (activeFilters?.advanced?.trim() ? 1 : 0) +
      (searchQuery?.trim() ? 1 : 0)
    );
  }, [activeFilters, searchQuery]);

  const clearAllProjectFilters = () => {
    setSearchQuery("");
    setActiveFilters({
      status: [],
      priority: [],
      lead: [],
      health: [],
      label: [],
      dates: [],
      members: [],
      creator: [],
      lead_team: [],
      milestones: [],
      title_summary: [],
      specific_project: [],
      advanced: "",
    });
  };
  const { dynamicLeads, dynamicMembers, dynamicCreators, dynamicLabels } =
    React.useMemo(() => {
      const uniqueLeadsMap = new Map();
      const uniqueMembersMap = new Map();
      const uniqueCreatorsMap = new Map();
      const uniqueLabelsSet = new Set();

      projects.forEach((p) => {
        if (p.lead) uniqueLeadsMap.set(p.lead.id, p.lead);
        if (p.creator) uniqueCreatorsMap.set(p.creator.id, p.creator);
        if (p.members) p.members.forEach((m) => uniqueMembersMap.set(m.id, m));
        if (p.labels) p.labels.forEach((l) => uniqueLabelsSet.add(l));
      });

      const userColors = [
        "#f26d78",
        "#3b82f6",
        "#f2c94c",
        "#22c55e",
        "#a855f7",
        "#ec4899",
        "#f97316",
        "#06b6d4",
      ];
      const leads = Array.from(uniqueLeadsMap.values()).map((u, i) => {
        const sub = u.username ? `@${u.username.replace(/^@/, "")}` : u.email;
        return {
          label: u.name ? (sub ? `${u.name} (${sub})` : u.name) : (u.username || u.email || "Lead"),
          actualValue: String(u.id),
          user: { ...u, color: u.color || userColors[i % userColors.length] },
        };
      });
      const members = Array.from(uniqueMembersMap.values()).map((u, i) => {
        const sub = u.username ? `@${u.username.replace(/^@/, "")}` : u.email;
        return {
          label: u.name ? (sub ? `${u.name} (${sub})` : u.name) : (u.username || u.email || "Member"),
          actualValue: String(u.id),
          user: { ...u, color: u.color || userColors[i % userColors.length] },
        };
      });
      const creators = Array.from(uniqueCreatorsMap.values()).map((u, i) => {
        const sub = u.username ? `@${u.username.replace(/^@/, "")}` : u.email;
        return {
          label: u.name ? (sub ? `${u.name} (${sub})` : u.name) : (u.username || u.email || "Creator"),
          actualValue: String(u.id),
          user: { ...u, color: u.color || userColors[i % userColors.length] },
        };
      });

      const filtered = Array.from(uniqueLabelsSet).filter((l) =>
        l.toLowerCase().includes(labelSearchTerm.toLowerCase()),
      );
      const labels = filtered.map((l) => ({
        label: l,
        icon: Tag,
        color: "text-[#e8e8e8]",
      }));

      if (
        labelSearchTerm &&
        !filtered.some((l) => l.toLowerCase() === labelSearchTerm.toLowerCase())
      ) {
        labels.push({
          label: `Add "${labelSearchTerm}"`,
          actualValue: labelSearchTerm,
          icon: Tag,
          color: "text-[#3b82f6]",
          isCustom: true,
        });
      }

      return {
        dynamicLeads: leads,
        dynamicMembers: members,
        dynamicCreators: creators,
        dynamicLabels: labels,
      };
    }, [projects, labelSearchTerm]);

  const applyAiFilter = (q) => {
    const parsed = parseAiFilterQuery(q, "projects");
    if (!parsed) return;

    const matchedUserIds = (itemsList) => {
      if (!currentUser || !Array.isArray(itemsList)) return [];
      const email = (
        currentUser?.primaryEmailAddress?.emailAddress ||
        currentUser?.emailAddresses?.[0]?.emailAddress ||
        ""
      ).toLowerCase();
      const name = (currentUser?.fullName || "").toLowerCase();
      return itemsList
        .filter((item) => {
          const uEmail = (item.user?.email || "").toLowerCase();
          const uName = (item.user?.name || "").toLowerCase();
          return (
            (email && uEmail && uEmail === email) ||
            (name && uName && uName === name)
          );
        })
        .map((item) => item.actualValue);
    };

    const matchMentionedUserIds = (itemsList) => {
      const mIds = new Set((parsed.memberIds || []).map(String));
      const mNames = new Set((parsed.memberNames || []).map((n) => n.toLowerCase()));
      if ((mIds.size === 0 && mNames.size === 0) || !Array.isArray(itemsList)) return [];
      return itemsList
        .filter((item) => {
          const idMatch = mIds.has(String(item.actualValue));
          const nameMatch = item.user?.name && mNames.has(item.user.name.toLowerCase());
          return idMatch || nameMatch;
        })
        .map((item) => item.actualValue);
    };

    const mentionedLeadIds = matchMentionedUserIds(dynamicLeads);
    const mentionedMemberIds = matchMentionedUserIds(dynamicMembers);

    const nextLeadIds = Array.from(
      new Set([
        ...(parsed.scope === "lead_me" ? matchedUserIds(dynamicLeads) : []),
        ...mentionedLeadIds,
      ]),
    );
    const nextMemberIds =
      mentionedMemberIds.length > 0
        ? mentionedMemberIds
        : parsed.memberIds && parsed.memberIds.length > 0 && mentionedLeadIds.length === 0
          ? parsed.memberIds
          : [];
    const nextCreatorIds =
      parsed.scope === "creator_me" ? matchedUserIds(dynamicCreators) : [];

    const hasStructured =
      (parsed.priorities?.length || 0) > 0 ||
      (parsed.statuses?.length || 0) > 0 ||
      (parsed.health?.length || 0) > 0 ||
      (parsed.dates?.length || 0) > 0 ||
      nextLeadIds.length > 0 ||
      nextMemberIds.length > 0 ||
      nextCreatorIds.length > 0 ||
      Boolean(parsed.advanced);

    if (hasStructured) {
      setActiveFilters((prev) => ({
        ...prev,
        priority: Array.from(
          new Set([...(prev.priority || []), ...(parsed.priorities || [])]),
        ),
        status: Array.from(
          new Set([...(prev.status || []), ...(parsed.statuses || [])]),
        ),
        health: Array.from(
          new Set([...(prev.health || []), ...(parsed.health || [])]),
        ),
        dates: Array.from(new Set([...(prev.dates || []), ...(parsed.dates || [])])),
        lead: Array.from(new Set([...(prev.lead || []), ...nextLeadIds])),
        members: Array.from(new Set([...(prev.members || []), ...nextMemberIds])),
        creator: Array.from(
          new Set([...(prev.creator || []), ...nextCreatorIds]),
        ),
        advanced: [prev.advanced, parsed.advanced].filter(Boolean).join(" ").trim(),
      }));
    } else if (parsed.searchQuery) {
      setSearchQuery(parsed.searchQuery);
    }

    setIsAiFilterOpen(false);
    setIsFilterOpen(false);
    setActiveFilterMenu(null);
    setAiFilterQuery("");
  };

  const [isMobile, setIsMobile] = React.useState(
    () => typeof window !== "undefined" && window.innerWidth < 768,
  );

  React.useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);


  React.useEffect(() => {
    if (isMobile && activeView === "timeline") {
      setActiveView("list");
    }
  }, [isMobile, activeView, setActiveView]);

  return (
    <div className="flex flex-col gap-3 mb-6 relative z-50 flex-shrink-0 px-2">
      {/* ROW 1: Title & New Project */}
      <div className="flex items-center justify-between gap-3 min-h-[38px]">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("open-mobile-nav"))}
            className="md:hidden p-1.5 -ml-1 text-zinc-600 dark:text-[#8a8f98] hover:text-zinc-900 dark:hover:text-white rounded-md hover:bg-black/[0.05] dark:hover:bg-white/[0.06] transition-colors shrink-0"
            aria-label="Open menu"
          >
            <Menu size={18} strokeWidth={1.75} />
          </button>
          <h1 className="text-base font-semibold tracking-tight text-zinc-900 dark:text-white truncate">
            Projects
          </h1>
        </div>
        {canManageProjects && projects.length > 0 && (
          <ActionTooltip label="Create new project" shortcut="C">
            <Button
              variant="primary"
              size="small"
              onClick={() => setIsCreateModalOpen(true)}
              className="h-[26px] sm:h-[28px] px-3 text-[11.5px] sm:text-[12px] rounded-full shrink-0"
            >
              <Plus size={13} strokeWidth={2.2} className="inline mr-1.5" />
              New Project
            </Button>
          </ActionTooltip>
        )}
      </div>

      <div className="h-px bg-black/[0.06] dark:bg-white/[0.06] w-full" />

      {/* ROW 2: Scope Selector & View Controls */}
      <div className="flex items-center justify-between">
        {/* Workspace Scope Selector */}
        <div className="relative">
          <ActionTooltip label="Filter by project scope">
            <Button
              size="small"
              variant="secondary"
              className="text-[12.5px] rounded-full h-[28px] px-3 bg-black/[0.04] hover:bg-black/[0.08] dark:bg-white/[0.04] dark:hover:bg-white/[0.08] text-zinc-800 dark:text-zinc-200 shadow-sm border-0"
            >
              <span>All projects</span>
              <Layers size={13} className="inline ml-1.5 text-zinc-500 dark:text-[#8a8f98]" />
            </Button>
          </ActionTooltip>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-3">
          <div className="relative flex items-center gap-1.5">
            <ActionTooltip label="Filter projects" shortcut="F">
              <Button
                variant={isFilterOpen ? "secondary" : "ghost"}
                size="small"
                onClick={() => {
                  setIsDisplayOptionsOpen(false);
                  setIsAiFilterOpen(false);
                  setIsFilterOpen(!isFilterOpen);
                  if (isFilterOpen) {
                    setActiveFilterMenu(null);
                    setActiveNestedFilterMenu(null);
                    setFilterSearchTerm("");
                    setLabelSearchTerm("");
                  }
                }}
                className={`flex-shrink-0 relative w-[28px] h-[28px] rounded-md p-0 flex items-center justify-center transition-colors ${
                  isFilterOpen || activeFilterCount > 0
                    ? "bg-black/[0.08] text-zinc-900 dark:bg-white/[0.1] dark:text-white"
                    : "bg-transparent text-zinc-500 hover:bg-black/[0.05] hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:bg-white/[0.06] dark:hover:text-[#e8e8e8]"
                }`}
              >
                <Filter size={13} />
                {activeFilterCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-accent text-white text-[9.5px] font-bold flex items-center justify-center shadow-xs">
                    {activeFilterCount}
                  </span>
                )}
              </Button>
            </ActionTooltip>

            <ActionTooltip label="Display options" shortcut="V">
              <Button
                variant={isDisplayOptionsOpen ? "secondary" : "ghost"}
                size="small"
                onClick={() => {
                  setIsFilterOpen(false);
                  setIsAiFilterOpen(false);
                  setActiveFilterMenu(null);
                  setActiveNestedFilterMenu(null);
                  setFilterSearchTerm("");
                  setLabelSearchTerm("");
                  setIsDisplayOptionsOpen(!isDisplayOptionsOpen);
                }}
                className={`flex-shrink-0 relative w-[28px] h-[28px] rounded-md p-0 flex items-center justify-center transition-colors ${
                  isDisplayOptionsOpen
                    ? "bg-black/[0.08] text-zinc-900 dark:bg-white/[0.1] dark:text-white"
                    : "bg-transparent text-zinc-500 hover:bg-black/[0.05] hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:bg-white/[0.06] dark:hover:text-[#e8e8e8]"
                }`}
              >
                <Settings2 size={13} />
                {isNonDefaultDisplay && (
                  <div className="absolute top-[3px] right-[3px] w-[5px] h-[5px] bg-[#3b82f6] rounded-full ring-[2px] ring-white dark:ring-[#1a1b1e]" />
                )}
              </Button>
            </ActionTooltip>

            {/* Filter Menu Dropdown */}
            {isFilterOpen && (
              <div
                ref={filterRef}
                className="absolute top-[calc(100%+16px)] right-0 w-[240px] max-w-[calc(100vw-32px)] bg-white dark:bg-[#1c1c1e] border border-black/[0.08] dark:border-white/5 rounded-xl shadow-2xl py-2 z-50 animate-in fade-in zoom-in-95 duration-100 flex flex-col text-zinc-900 dark:text-white"
              >
                <div className="px-2 pb-2 border-b border-black/[0.06] dark:border-white/5 mb-1.5">
                  <div className="relative flex items-center">
                    <input
                      type="text"
                      placeholder="Add Filter..."
                      value={filterSearchTerm}
                      onChange={(e) => setFilterSearchTerm(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          e.preventDefault();
                          e.stopPropagation();
                          setIsFilterOpen(false);
                          setActiveFilterMenu(null);
                          setActiveNestedFilterMenu(null);
                          setFilterSearchTerm("");
                          e.currentTarget.blur();
                          return;
                        }
                        if (e.key === "Enter") {
                          e.preventDefault();
                          const term = filterSearchTerm.trim().toLowerCase();
                          if (term) {
                            setSearchQuery(term);
                            setIsFilterOpen(false);
                            setFilterSearchTerm("");
                          }
                        }
                      }}
                      className="w-full bg-transparent text-[13px] text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-[#8a8f98] pl-2 pr-2 py-1.5 outline-none"
                      autoFocus
                    />
                  </div>
                </div>

                <div className="flex flex-col px-1 pb-1.5 border-b border-black/[0.06] dark:border-white/5 mb-1.5 gap-0.5 relative">
                  <AiFilterMenuButton
                    onClick={() => {
                      setIsFilterOpen(false);
                      setActiveFilterMenu(null);
                      setIsAiFilterOpen(true);
                      setTimeout(() => aiFilterInputRef.current?.focus(), 50);
                    }}
                  />
                  <AdvancedFilterMenuItem
                    isOpen={activeFilterMenu === "Advanced filter"}
                    onToggleOpen={() =>
                      setActiveFilterMenu(
                        activeFilterMenu === "Advanced filter"
                          ? null
                          : "Advanced filter",
                      )
                    }
                    onHoverOpen={() => setActiveFilterMenu("Advanced filter")}
                    value={activeFilters.advanced || ""}
                    placeholder={FILTER_PRESETS.projects.advancedPlaceholder}
                    examples={FILTER_PRESETS.projects.advancedExamples}
                    onApply={(val) => {
                      setActiveFilters((prev) => ({
                        ...prev,
                        advanced: val,
                      }));
                      setActiveFilterMenu(null);
                      setIsFilterOpen(false);
                    }}
                    onClear={() =>
                      setActiveFilters((prev) => ({ ...prev, advanced: "" }))
                    }
                    onClose={() => setActiveFilterMenu(null)}
                  />
                </div>

                <div
                  className={`flex flex-col px-1 pb-1.5 border-b border-black/[0.06] dark:border-white/5 mb-1.5 gap-0.5 ${
                    filterSearchTerm.trim()
                      ? "overflow-y-auto max-h-[300px]"
                      : "overflow-y-auto max-h-[300px] md:overflow-visible md:max-h-none"
                  }`}
                >
                  {(() => {
                    const allOptions = [
                      {
                        label: "Priority",
                        icon: Signal,
                        category: "priority",
                        subItems: [
                          {
                            label: "No priority",
                            icon: PRIORITY_FILTER_ICONS["No priority"],
                          },
                          {
                            label: "Urgent",
                            icon: PRIORITY_FILTER_ICONS.Urgent,
                          },
                          {
                            label: "High",
                            icon: PRIORITY_FILTER_ICONS.High,
                          },
                          {
                            label: "Medium",
                            icon: PRIORITY_FILTER_ICONS.Medium,
                          },
                          {
                            label: "Low",
                            icon: PRIORITY_FILTER_ICONS.Low,
                          },
                        ],
                      },
                      {
                        label: "Status",
                        icon: CircleDashed,
                        category: "status",
                        subItems: PROJECT_STATUS_OPTIONS.map((opt) => ({
                          label: opt.value,
                          icon: STATUS_FILTER_ICONS[opt.value],
                        })),
                      },
                      {
                        label: "Lead",
                        icon: User,
                        category: "lead",
                        subItems:
                          dynamicLeads.length > 0
                            ? dynamicLeads
                            : [
                                {
                                  label: "No leads",
                                  icon: User,
                                  color: "text-[#8a8f98]",
                                },
                              ],
                      },
                      {
                        label: "Labels",
                        icon: Tag,
                        category: "label",
                        subItems:
                          dynamicLabels.length > 0
                            ? dynamicLabels
                            : [
                                {
                                  label: "No labels",
                                  icon: Tag,
                                  color: "text-[#8a8f98]",
                                },
                              ],
                      },
                      {
                        label: "Health",
                        icon: Activity,
                        category: "health",
                        subItems: HEALTH_OPTIONS.map((opt) => ({
                          label: opt.value,
                          icon: HEALTH_FILTER_ICONS[opt.value],
                        })),
                      },
                      {
                        label: "Dates",
                        icon: Calendar,
                        category: "dates",
                        subItems: [
                          {
                            label: "Start date",
                            icon: Calendar,
                            color: "text-[#e8e8e8]",
                            nestedItems: [
                              { label: "Today" },
                              { label: "Last 3 days" },
                              { label: "This week" },
                              { label: "This month" },
                              { label: "Last 3 months" },
                              { label: "Specific date..." },
                            ],
                          },
                          {
                            label: "Target date",
                            icon: Calendar,
                            color: "text-[#e8e8e8]",
                            nestedItems: [
                              { label: "Today" },
                              { label: "Last 3 days" },
                              { label: "This week" },
                              { label: "This month" },
                              { label: "Last 3 months" },
                              { label: "Specific date..." },
                            ],
                          },
                          {
                            label: "Created at",
                            icon: Calendar,
                            color: "text-[#e8e8e8]",
                            nestedItems: [
                              { label: "Today" },
                              { label: "Last 3 days" },
                              { label: "This week" },
                              { label: "This month" },
                              { label: "Last 3 months" },
                              { label: "Specific date..." },
                            ],
                          },
                          {
                            label: "Last modified",
                            icon: Calendar,
                            color: "text-[#e8e8e8]",
                            nestedItems: [
                              { label: "Today" },
                              { label: "Last 3 days" },
                              { label: "This week" },
                              { label: "This month" },
                              { label: "Last 3 months" },
                              { label: "Specific date..." },
                            ],
                          },
                          {
                            label: "Completion date",
                            icon: Calendar,
                            color: "text-[#e8e8e8]",
                            nestedItems: [
                              { label: "Today" },
                              { label: "Last 3 days" },
                              { label: "This week" },
                              { label: "This month" },
                              { label: "Last 3 months" },
                              { label: "Specific date..." },
                            ],
                          },
                        ],
                      },
                      {
                        label: "Members",
                        icon: Users,
                        category: "members",
                        subItems:
                          dynamicMembers.length > 0
                            ? dynamicMembers
                            : [
                                {
                                  label: "No members",
                                  icon: Users,
                                  color: "text-[#8a8f98]",
                                },
                              ],
                      },
                      {
                        label: "Creator",
                        icon: UserPen,
                        category: "creator",
                        subItems:
                          dynamicCreators.length > 0
                            ? dynamicCreators
                            : [
                                {
                                  label: "No creators",
                                  icon: UserPen,
                                  color: "text-[#8a8f98]",
                                },
                              ],
                      },
                      {
                        label: "Lead team",
                        icon: Contact,
                        category: "lead_team",
                        subItems: [
                          {
                            label: "Engineering",
                            icon: Contact,
                            color: "text-[#e8e8e8]",
                          },
                          {
                            label: "Design",
                            icon: Contact,
                            color: "text-[#e8e8e8]",
                          },
                          {
                            label: "Product",
                            icon: Contact,
                            color: "text-[#e8e8e8]",
                          },
                        ],
                      },
                      {
                        label: "Milestones",
                        icon: Diamond,
                        category: "milestones",
                        subItems: [
                          {
                            label: "Alpha Release",
                            icon: Diamond,
                            color: "text-[#e8e8e8]",
                          },
                          {
                            label: "Beta Launch",
                            icon: Diamond,
                            color: "text-[#e8e8e8]",
                          },
                          {
                            label: "App Store Submission",
                            icon: Diamond,
                            color: "text-[#e8e8e8]",
                          },
                        ],
                      },
                      {
                        label: "Specific project",
                        icon: Box,
                        category: "specific_project",
                        subItems: projects.map((p) => ({
                          label: p.name,
                          icon: Box,
                          color: "text-[#e8e8e8]",
                        })),
                      },
                    ];

                    const filterQuery = filterSearchTerm.trim().toLowerCase();

                    if (filterQuery) {
                      const matches = [];
                      allOptions.forEach((opt) => {
                        if (opt.subItems) {
                          opt.subItems.forEach((sub) => {
                            if (
                              sub.label.toLowerCase().includes(filterQuery) ||
                              opt.label.toLowerCase().includes(filterQuery)
                            ) {
                              matches.push({
                                ...sub,
                                category: opt.category,
                                categoryLabel: opt.label,
                                parentIcon: opt.icon,
                              });
                            }
                          });
                        }
                      });

                      if (matches.length === 0) {
                        return (
                          <div className="px-3 py-2 text-[12px] text-zinc-500 dark:text-[#8a8f98]">
                            No results found
                          </div>
                        );
                      }

                      return matches.map((match, idx) => {
                        const valToToggle = match.actualValue || match.label;
                        const isSelected =
                          activeFilters[match.category]?.includes(valToToggle);
                        return (
                          <button
                            key={idx}
                            onClick={(e) => {
                              if (
                                !match.nestedItems &&
                                match.label !== "No leads" &&
                                match.label !== "No labels" &&
                                match.label !== "No members" &&
                                match.label !== "No creators"
                              ) {
                                e.stopPropagation();
                                toggleFilter(match.category, valToToggle);
                                setIsFilterOpen(false);
                                setFilterSearchTerm("");
                              }
                            }}
                            className={`flex flex-col items-start px-2.5 py-1.5 text-[13px] text-zinc-800 dark:text-[#e8e8e8] hover:bg-black/5 dark:hover:bg-white/5 rounded-md w-full transition-colors group ${
                              match.label === "No leads" ||
                              match.label === "No labels" ||
                              match.label === "No members" ||
                              match.label === "No creators" ||
                              match.nestedItems
                                ? "cursor-default opacity-50"
                                : ""
                            }`}
                          >
                            <div className="flex items-center gap-1.5 text-[10px] text-zinc-500 dark:text-[#8a8f98] font-medium uppercase mb-0.5 tracking-wider">
                              <match.parentIcon size={10} />
                              {match.categoryLabel}
                            </div>
                            <div className="flex items-center justify-between w-full">
                              <div className="flex items-center gap-2.5">
                                <div
                                  className={`flex-shrink-0 w-3.5 h-3.5 border rounded flex items-center justify-center transition-colors ${
                                    isSelected
                                      ? "bg-[#3b82f6] border-[#3b82f6]"
                                      : "bg-transparent border-black/15 group-hover:border-black/30 dark:border-white/10 dark:group-hover:border-white/20"
                                  }`}
                                >
                                  {isSelected && (
                                    <Check size={10} className="text-white" />
                                  )}
                                </div>
                                {match.user ? (
                                  <div
                                    className="w-[18px] h-[18px] rounded-full flex items-center justify-center text-[9px] font-bold text-white uppercase flex-shrink-0"
                                    style={{
                                      backgroundColor:
                                        match.user.color || "#f26d78",
                                    }}
                                  >
                                    {match.user.avatar ||
                                      match.user.name?.charAt(0) ||
                                      "?"}
                                  </div>
                                ) : match.icon ? (
                                  <match.icon
                                    size={13}
                                    className={`${match.color || ""} flex-shrink-0`}
                                  />
                                ) : null}
                                <span className="whitespace-nowrap truncate">
                                  {match.label}
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      });
                    }

                    return allOptions.map((item, itemIdx) => {
                      const isOpen = activeFilterMenu === item.label;
                      const hasNestedFlyout = Boolean(
                        item.subItems?.some((s) => s.nestedItems),
                      );
                      const alignBottom = itemIdx >= 8;
                      return (
                        <div
                          key={item.label}
                          className="relative"
                          onMouseEnter={() => {
                            if (typeof window !== "undefined" && window.innerWidth >= 1024) {
                              setActiveFilterMenu(item.label);
                            }
                          }}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveFilterMenu(isOpen ? null : item.label);
                            }}
                            className="flex items-center justify-between px-2.5 py-1.5 text-[13px] text-zinc-800 dark:text-[#e8e8e8] hover:bg-black/5 dark:hover:bg-white/5 hover:text-zinc-900 dark:hover:text-white rounded-md w-full transition-colors group cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5">
                              <item.icon
                                size={14}
                                className="text-zinc-500 dark:text-[#8a8f98] group-hover:text-zinc-900 dark:group-hover:text-[#e8e8e8]"
                              />
                              {item.label}
                            </div>
                            {item.subItems && (
                              <ChevronRight
                                size={12}
                                className={`text-zinc-500 dark:text-[#8a8f98] transition-transform ${isOpen ? "rotate-90 lg:rotate-0 opacity-100" : "opacity-50 group-hover:opacity-100"}`}
                              />
                            )}
                          </button>

                          {isOpen && item.subItems && (
                            <>
                              {/* Mobile & Tablet inline accordion */}
                              <div className="lg:hidden flex flex-col py-1 pl-3 pr-1 bg-black/[0.02] dark:bg-white/[0.02] border-y border-black/[0.04] dark:border-white/[0.04]">
                                {item.category === "label" && (
                                  <div className="px-1 py-1 pb-1.5 border-b border-black/[0.06] dark:border-white/5 mb-1">
                                    <input
                                      type="text"
                                      placeholder="Search or add custom label..."
                                      value={labelSearchTerm}
                                      onChange={(e) =>
                                        setLabelSearchTerm(e.target.value)
                                      }
                                      className="w-full bg-zinc-100 dark:bg-[#2a2a2c] text-zinc-900 dark:text-[#e8e8e8] placeholder:text-zinc-400 dark:placeholder:text-[#8a8f98] text-[12px] rounded-md px-2 py-1 outline-none border border-black/10 dark:border-transparent focus:border-black/20 dark:focus:border-white/10"
                                      onClick={(e) => e.stopPropagation()}
                                    />
                                  </div>
                                )}
                                {item.subItems.map((subItem) => {
                                  const valToToggle =
                                    subItem.actualValue || subItem.label;
                                  const isSelected =
                                    activeFilters[item.category]?.includes(
                                      valToToggle,
                                    );
                                  const isNestedOpen =
                                    activeNestedFilterMenu === subItem.label;
                                  return (
                                    <div key={subItem.label} className="flex flex-col">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          if (subItem.nestedItems) {
                                            setActiveNestedFilterMenu(
                                              isNestedOpen ? null : subItem.label,
                                            );
                                          } else if (
                                            subItem.label !== "No leads" &&
                                            subItem.label !== "No labels" &&
                                            subItem.label !== "No members" &&
                                            subItem.label !== "No creators"
                                          ) {
                                            toggleFilter(item.category, valToToggle);
                                            setIsFilterOpen(false);
                                          }
                                        }}
                                        className={`flex items-center justify-between px-2 py-1.5 text-[12.5px] text-zinc-800 dark:text-[#e8e8e8] hover:bg-black/5 dark:hover:bg-white/5 rounded-md w-full text-left ${
                                          subItem.label === "No leads" ||
                                          subItem.label === "No labels" ||
                                          subItem.label === "No members" ||
                                          subItem.label === "No creators"
                                            ? "cursor-default opacity-50"
                                            : ""
                                        }`}
                                      >
                                        <div className="flex items-center gap-2 min-w-0">
                                          {!subItem.nestedItems && (
                                            <div
                                              className={`flex-shrink-0 w-3.5 h-3.5 border rounded flex items-center justify-center transition-colors ${
                                                isSelected
                                                  ? "bg-[#3b82f6] border-[#3b82f6]"
                                                  : "bg-transparent border-black/15 dark:border-white/10"
                                              }`}
                                            >
                                              {isSelected && (
                                                <Check size={10} className="text-white" />
                                              )}
                                            </div>
                                          )}
                                          {subItem.user ? (
                                            <div
                                              className="w-[18px] h-[18px] rounded-full flex items-center justify-center text-[9px] font-bold text-white uppercase flex-shrink-0"
                                              style={{
                                                backgroundColor:
                                                  subItem.user.color || "#f26d78",
                                              }}
                                            >
                                              {subItem.user.avatar ||
                                                subItem.user.name?.charAt(0) ||
                                                "?"}
                                            </div>
                                          ) : subItem.icon ? (
                                            <subItem.icon
                                              size={13}
                                              className={`${subItem.color || ""} flex-shrink-0`}
                                            />
                                          ) : null}
                                          <span className="truncate">
                                            {subItem.label}
                                          </span>
                                        </div>
                                        {subItem.nestedItems && (
                                          <ChevronRight
                                            size={12}
                                            className={`text-zinc-500 dark:text-[#8a8f98] transition-transform ${isNestedOpen ? "rotate-90" : ""}`}
                                          />
                                        )}
                                      </button>
                                      {isNestedOpen && subItem.nestedItems && (
                                        <div className="pl-5 py-1 flex flex-col gap-0.5">
                                          {subItem.nestedItems.map((nestedItem) => {
                                            const isNestedSelected =
                                              activeFilters[item.category]?.includes(
                                                nestedItem.label,
                                              );
                                            return (
                                              <button
                                                key={nestedItem.label}
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  if (
                                                    nestedItem.label ===
                                                    "Specific date..."
                                                  ) {
                                                    setCustomDateCategory(
                                                      subItem.label,
                                                    );
                                                    setIsCustomDateModalOpen(true);
                                                    setIsFilterOpen(false);
                                                  } else {
                                                    toggleFilter(
                                                      item.category,
                                                      nestedItem.label,
                                                    );
                                                    setIsFilterOpen(false);
                                                  }
                                                }}
                                                className="flex items-center gap-2 px-2 py-1 text-[12px] text-zinc-600 dark:text-[#8a8f98] hover:text-zinc-900 dark:hover:text-white"
                                              >
                                                <div
                                                  className={`w-3 h-3 border rounded flex items-center justify-center shrink-0 ${isNestedSelected ? "bg-[#3b82f6] border-[#3b82f6]" : "border-black/15 dark:border-white/10"}`}
                                                >
                                                  {isNestedSelected && (
                                                    <Check size={8} className="text-white" />
                                                  )}
                                                </div>
                                                <span>{nestedItem.label}</span>
                                              </button>
                                            );
                                          })}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>

                              {/* Desktop floating flyout */}
                              <div
                                className={`hidden lg:flex absolute ${alignBottom ? "bottom-0" : "top-0"} right-[calc(100%+8px)] min-w-[180px] max-w-[320px] w-max bg-white dark:bg-[#1c1c1e] border border-black/[0.08] dark:border-white/5 rounded-xl shadow-2xl p-1 z-[60] animate-in fade-in zoom-in-95 flex-col gap-0.5 before:absolute before:-right-[8px] before:top-0 before:w-[8px] before:h-full`}
                              >
                                {item.category === "label" && (
                                  <div className="px-1 py-1 pb-1.5 border-b border-black/[0.06] dark:border-white/5 mb-1 shrink-0">
                                    <input
                                      type="text"
                                      placeholder="Search or add custom label..."
                                      value={labelSearchTerm}
                                      onChange={(e) =>
                                        setLabelSearchTerm(e.target.value)
                                      }
                                      className="w-full bg-zinc-100 dark:bg-[#2a2a2c] text-zinc-900 dark:text-[#e8e8e8] placeholder:text-zinc-400 dark:placeholder:text-[#8a8f98] text-[12px] rounded-md px-2 py-1 outline-none border border-black/10 dark:border-transparent focus:border-black/20 dark:focus:border-white/10"
                                      onClick={(e) => e.stopPropagation()}
                                    />
                                  </div>
                                )}
                                <div
                                  className={
                                    hasNestedFlyout
                                      ? "flex flex-col gap-0.5"
                                      : "max-h-[280px] overflow-y-auto overflow-x-hidden custom-scrollbar flex flex-col gap-0.5"
                                  }
                                >
                                {item.subItems.map((subItem) => {
                                  const valToToggle =
                                    subItem.actualValue || subItem.label;
                                  const isSelected =
                                    activeFilters[item.category]?.includes(
                                      valToToggle,
                                    );
                                  return (
                                    <div
                                      key={subItem.label}
                                      className="relative"
                                      onMouseEnter={() =>
                                        subItem.nestedItems &&
                                        setActiveNestedFilterMenu(subItem.label)
                                      }
                                    >
                                      <button
                                        onClick={(e) => {
                                          if (
                                            !subItem.nestedItems &&
                                            subItem.label !== "No leads" &&
                                            subItem.label !== "No labels" &&
                                            subItem.label !== "No members" &&
                                            subItem.label !== "No creators"
                                          ) {
                                            e.stopPropagation();
                                            toggleFilter(
                                              item.category,
                                              valToToggle,
                                            );
                                          }
                                        }}
                                        className={`flex items-center justify-between px-2.5 py-1.5 text-[13px] text-zinc-800 dark:text-[#e8e8e8] hover:bg-black/5 dark:hover:bg-white/5 rounded-md w-full transition-colors group ${
                                          subItem.label === "No leads" ||
                                          subItem.label === "No labels" ||
                                          subItem.label === "No members" ||
                                          subItem.label === "No creators"
                                            ? "cursor-default opacity-50"
                                            : ""
                                        }`}
                                      >
                                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                          <div
                                            className={`flex-shrink-0 w-3.5 h-3.5 border rounded flex items-center justify-center transition-colors ${
                                              isSelected
                                                ? "bg-[#3b82f6] border-[#3b82f6]"
                                                : "bg-transparent border-black/15 group-hover:border-black/30 dark:border-white/10 dark:group-hover:border-white/20"
                                            }`}
                                          >
                                            {isSelected && (
                                              <Check
                                                size={10}
                                                className="text-white"
                                              />
                                            )}
                                          </div>
                                          {subItem.user ? (
                                            <div
                                              className="w-[18px] h-[18px] rounded-full flex items-center justify-center text-[9px] font-bold text-white uppercase flex-shrink-0"
                                              style={{
                                                backgroundColor:
                                                  subItem.user.color || "#f26d78",
                                              }}
                                            >
                                              {subItem.user.avatar ||
                                                subItem.user.name?.charAt(0) ||
                                                "?"}
                                            </div>
                                          ) : subItem.icon ? (
                                            <subItem.icon
                                              size={13}
                                              className={`${subItem.color || ""} flex-shrink-0`}
                                            />
                                          ) : null}
                                          <span className="whitespace-nowrap truncate">
                                            {subItem.label}
                                          </span>
                                        </div>
                                        {subItem.count && !subItem.nestedItems && (
                                          <span className="text-zinc-500 dark:text-[#8a8f98] text-[11px] ml-3">
                                            {subItem.count}
                                          </span>
                                        )}
                                        {subItem.nestedItems && (
                                          <ChevronRight
                                            size={12}
                                            className="text-zinc-500 dark:text-[#8a8f98] opacity-50 group-hover:opacity-100 flex-shrink-0 ml-3"
                                          />
                                        )}
                                      </button>

                                      {activeNestedFilterMenu === subItem.label &&
                                        subItem.nestedItems && (
                                          <div className="absolute top-0 right-[calc(100%+8px)] min-w-[200px] w-max bg-white dark:bg-[#1c1c1e] border border-black/[0.08] dark:border-white/5 rounded-xl shadow-2xl p-1 z-[70] animate-in fade-in zoom-in-95 flex flex-col gap-0.5 before:absolute before:-right-[8px] before:top-0 before:w-[8px] before:h-full">
                                            <div className="px-2 py-1.5 border-b border-black/[0.06] dark:border-white/5 mb-0.5">
                                              <input
                                                type="text"
                                                placeholder="Filter..."
                                                className="w-full bg-transparent text-[13px] text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-[#8a8f98] outline-none"
                                                onClick={(e) => e.stopPropagation()}
                                              />
                                            </div>
                                            {subItem.nestedItems.map(
                                              (nestedItem) => {
                                                const isNestedSelected =
                                                  activeFilters[
                                                    item.category
                                                  ]?.includes(nestedItem.label);
                                                return (
                                                  <button
                                                    key={nestedItem.label}
                                                    onClick={(e) => {
                                                      e.stopPropagation();
                                                      if (
                                                        nestedItem.label ===
                                                        "Specific date..."
                                                      ) {
                                                        setCustomDateCategory(
                                                          subItem.label,
                                                        );
                                                        setIsCustomDateModalOpen(
                                                          true,
                                                        );
                                                        setIsFilterOpen(false);
                                                      } else {
                                                        toggleFilter(
                                                          item.category,
                                                          nestedItem.label,
                                                        );
                                                      }
                                                    }}
                                                    className="flex items-center justify-between px-2.5 py-1.5 text-[13px] text-zinc-800 dark:text-[#e8e8e8] hover:bg-black/5 dark:hover:bg-white/5 rounded-md w-full transition-colors group"
                                                  >
                                                    <div className="flex items-center gap-2.5">
                                                      <div
                                                        className={`flex-shrink-0 w-3.5 h-3.5 border rounded flex items-center justify-center transition-colors ${
                                                          isNestedSelected
                                                            ? "bg-[#3b82f6] border-[#3b82f6]"
                                                            : "bg-transparent border-black/15 group-hover:border-black/30 dark:border-white/10 dark:group-hover:border-white/20"
                                                        }`}
                                                      >
                                                        {isNestedSelected && (
                                                          <Check
                                                            size={10}
                                                            className="text-white"
                                                          />
                                                        )}
                                                      </div>
                                                      <span className="truncate">
                                                        {nestedItem.label}
                                                      </span>
                                                    </div>
                                                    {nestedItem.count && (
                                                      <span className="text-zinc-500 dark:text-[#8a8f98] text-[11px] ml-3">
                                                        {nestedItem.count}
                                                      </span>
                                                    )}
                                                  </button>
                                                );
                                              },
                                            )}
                                          </div>
                                        )}
                                    </div>
                                  );
                                })}
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    });
                  })()}
                </div>

                <div className="flex flex-col px-1 pb-1.5 border-b border-black/[0.06] dark:border-white/5 mb-1.5 gap-0.5">
                  {[
                    {
                      label: "Title & summary",
                      icon: Feather,
                      category: "title_summary",
                      isCustomInput: true,
                      placeholder: "Filter by title & summary...",
                    },
                  ].map((item) => {
                    const isOpen = activeFilterMenu === item.label;
                    return (
                      <div
                        key={item.label}
                        className="relative"
                        onMouseEnter={() => {
                          if (typeof window !== "undefined" && window.innerWidth >= 1024) {
                            setActiveFilterMenu(item.label);
                          }
                        }}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveFilterMenu(isOpen ? null : item.label);
                          }}
                          className="flex items-center justify-between px-2.5 py-1.5 text-[13px] text-zinc-800 dark:text-[#e8e8e8] hover:bg-black/5 dark:hover:bg-white/5 hover:text-zinc-900 dark:hover:text-white rounded-md w-full transition-colors group cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5">
                            <item.icon
                              size={14}
                              className="text-zinc-500 dark:text-[#8a8f98] group-hover:text-zinc-900 dark:group-hover:text-[#e8e8e8]"
                            />
                            {item.label}
                          </div>
                        </button>

                        {isOpen &&
                          item.isCustomInput && (
                            <div className="absolute bottom-0 right-0 lg:right-[calc(100%+8px)] w-[280px] max-w-[calc(100vw-32px)] bg-white dark:bg-[#1c1c1e] border border-black/[0.08] dark:border-white/5 rounded-xl shadow-2xl p-3 z-[60] animate-in fade-in zoom-in-95 flex flex-col gap-3">
                            <div className="text-[13px] text-zinc-900 dark:text-white font-medium">
                              {item.placeholder}
                            </div>
                            <input
                              type="text"
                              className="w-full bg-zinc-50 dark:bg-[#1c1c1e] border border-[#3b82f6] rounded-md px-3 py-1.5 text-[13px] text-zinc-900 dark:text-white outline-none focus:ring-1 focus:ring-[#3b82f6] shadow-sm transition-shadow"
                              autoFocus
                              defaultValue={
                                activeFilters[item.category]?.[0] || ""
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  const val = e.target.value.trim();
                                  setActiveFilters((prev) => ({
                                    ...prev,
                                    [item.category]: val ? [val] : [],
                                  }));
                                  setActiveFilterMenu(null);
                                }
                              }}
                              id={`custom-input-${item.category}`}
                            />
                            <div className="flex justify-end gap-2 mt-1">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveFilterMenu(null);
                                }}
                                className="px-3 py-1.5 text-[12px] text-zinc-600 dark:text-[#e8e8e8] hover:bg-black/5 dark:hover:bg-white/5 rounded-md transition-colors"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const val = document
                                    .getElementById(
                                      `custom-input-${item.category}`,
                                    )
                                    ?.value.trim();
                                  setActiveFilters((prev) => ({
                                    ...prev,
                                    [item.category]: val ? [val] : [],
                                  }));
                                  setActiveFilterMenu(null);
                                }}
                                className="px-3 py-1.5 text-[12px] text-white bg-[#3b82f6] hover:bg-[#3b82f6]/90 rounded-md transition-colors"
                              >
                                Apply
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                {activeFilterCount > 0 && (
                  <div className="mt-1 pt-1.5 px-2 border-t border-black/[0.06] dark:border-white/5">
                    <button
                      type="button"
                      onClick={() => {
                        clearAllProjectFilters();
                        setIsFilterOpen(false);
                        setActiveFilterMenu(null);
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 text-[12px] font-medium transition-colors cursor-pointer"
                    >
                      <span>Clear all filters</span>
                      <RotateCcw size={12} />
                    </button>
                  </div>
                )}
              </div>
            )}

            <AnimatePresence>
              {isAiFilterOpen && (
                <AiFilterPopover
                  mode="projects"
                  projects={projects}
                  popoverRef={aiFilterRef}
                  inputRef={aiFilterInputRef}
                  query={aiFilterQuery}
                  setQuery={setAiFilterQuery}
                  placeholder={FILTER_PRESETS.projects.aiPlaceholder}
                  suggestions={FILTER_PRESETS.projects.aiSuggestions}
                  onApply={applyAiFilter}
                  onClose={() => {
                    setIsAiFilterOpen(false);
                    setAiFilterQuery("");
                  }}
                />
              )}
            </AnimatePresence>

            {/* Display Options Panel Popover */}
            {isDisplayOptionsOpen && (
              <div
                ref={displayOptionsRef}
                className="absolute top-[calc(100%+16px)] right-0 w-[310px] max-w-[calc(100vw-32px)] bg-white dark:bg-[#1c1c1e] border border-black/[0.08] dark:border-white/5 rounded-xl shadow-2xl p-3 z-50 animate-in fade-in zoom-in-95 duration-100 flex flex-col gap-3"
              >
                <SegmentedControl
                  aria-label="Project layout view"
                  selectedKeys={[activeView]}
                  onSelectionChange={(keys) => {
                    const next = Array.from(keys)[0];
                    if (next && next !== activeView) {
                      setActiveView(String(next));
                    }
                  }}
                  className="w-full flex"
                >
                  <SegmentedControlItem id="list" className="flex-1 gap-1.5">
                    <AlignJustify size={14} aria-hidden />
                    <span>List</span>
                  </SegmentedControlItem>
                  <SegmentedControlItem id="board" className="flex-1 gap-1.5">
                    <LayoutGrid size={14} aria-hidden />
                    <span>Board</span>
                  </SegmentedControlItem>
                  {!isMobile && (
                    <SegmentedControlItem id="timeline" className="flex-1 gap-1.5">
                      <AlignLeft size={14} aria-hidden />
                      <span>Timeline</span>
                    </SegmentedControlItem>
                  )}
                </SegmentedControl>

                <div className="px-1 flex flex-col gap-3 pb-3 border-b border-black/[0.06] dark:border-white/5">
                  <div className="flex items-center justify-between">
                    <label className="text-[12px] font-medium text-zinc-600 dark:text-[#8a8f98]">
                      {activeView === "board"
                        ? "Columns Grouping"
                        : activeView === "timeline"
                          ? "Row Grouping"
                          : "Grouping"}
                    </label>
                    <div className="relative">
                      <select
                        value={
                          currentViewConfig.grouping ||
                          currentViewConfig.columnsGrouping ||
                          "status"
                        }
                        onChange={(e) =>
                          updateViewSetting(
                            activeView,
                            activeView === "board"
                              ? "columnsGrouping"
                              : "grouping",
                            e.target.value,
                          )
                        }
                        className="bg-zinc-100 dark:bg-[#2c2d30] border border-black/[0.08] dark:border-transparent dark:hover:border-white/10 rounded-md pl-2.5 pr-6 py-1 text-[12px] text-zinc-900 dark:text-white outline-none h-[26px] w-[130px] appearance-none cursor-pointer"
                      >
                        <option value="none">No grouping</option>
                        <option value="status">Status</option>
                        <option value="priority">Priority</option>
                        <option value="lead">Lead</option>
                        <option value="health">Health</option>
                      </select>
                      <ChevronDown
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 dark:text-[#8a8f98] pointer-events-none"
                        size={13}
                      />
                    </div>
                  </div>

                  {activeView === "list" && (
                    <div className="flex items-center justify-between">
                      <label className="text-[12px] font-medium text-zinc-600 dark:text-[#8a8f98]">
                        Ordering
                      </label>
                      <div className="relative">
                        <select
                          value={currentViewConfig.ordering || "manual"}
                          onChange={(e) =>
                            updateViewSetting(
                              "list",
                              "ordering",
                              e.target.value,
                            )
                          }
                          className="bg-zinc-100 dark:bg-[#2c2d30] border border-black/[0.08] dark:border-transparent dark:hover:border-white/10 rounded-md pl-2.5 pr-6 py-1 text-[12px] text-zinc-900 dark:text-white outline-none h-[26px] w-[130px] appearance-none cursor-pointer"
                        >
                          <option value="manual">Manual</option>
                          <option value="status">Status</option>
                          <option value="priority">Priority</option>
                        </select>
                        <ChevronDown
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 dark:text-[#8a8f98] pointer-events-none"
                          size={13}
                        />
                      </div>
                    </div>
                  )}

                  {activeView === "board" && (
                    <div className="flex items-center justify-between">
                      <label className="text-[12px] font-medium text-zinc-600 dark:text-[#8a8f98]">
                        Swimlanes
                      </label>
                      <div className="relative">
                        <select
                          value={currentViewConfig.rowsSubgrouping || "none"}
                          onChange={(e) =>
                            updateViewSetting(
                              "board",
                              "rowsSubgrouping",
                              e.target.value,
                            )
                          }
                          className="bg-zinc-100 dark:bg-[#2c2d30] border border-black/[0.08] dark:border-transparent dark:hover:border-white/10 rounded-md pl-2.5 pr-6 py-1 text-[12px] text-zinc-900 dark:text-white outline-none h-[26px] w-[130px] appearance-none cursor-pointer"
                        >
                          <option value="none">None</option>
                          <option value="lead">Lead</option>
                          <option value="priority">Priority</option>
                        </select>
                        <ChevronDown
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 dark:text-[#8a8f98] pointer-events-none"
                          size={13}
                        />
                      </div>
                    </div>
                  )}

                  {activeView === "timeline" && (
                    <div className="flex items-center justify-between">
                      <label className="text-[12px] font-medium text-zinc-600 dark:text-[#8a8f98]">
                        Zoom Level
                      </label>
                      <div className="relative">
                        <select
                          value={currentViewConfig.zoom || "Quarter"}
                          onChange={(e) =>
                            updateViewSetting(
                              "timeline",
                              "zoom",
                              e.target.value,
                            )
                          }
                          className="bg-zinc-100 dark:bg-[#2c2d30] border border-black/[0.08] dark:border-transparent dark:hover:border-white/10 rounded-md pl-2.5 pr-6 py-1 text-[12px] text-zinc-900 dark:text-white outline-none h-[26px] w-[130px] appearance-none cursor-pointer"
                        >
                          <option value="Year">Year</option>
                          <option value="Quarter">Quarter</option>
                          <option value="Month">Month</option>
                          <option value="Week">Week</option>
                        </select>
                        <ChevronDown
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 dark:text-[#8a8f98] pointer-events-none"
                          size={13}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="px-1 flex flex-col gap-3 pb-3 border-b border-black/[0.06] dark:border-white/5">
                  {activeView !== "timeline" && (
                    <div className="flex items-center justify-between">
                      <label className="text-[12px] font-medium text-zinc-600 dark:text-[#8a8f98]">
                        Show closed projects
                      </label>
                      <div className="relative">
                        <select
                          value={currentViewConfig.showClosedProjects || "all"}
                          onChange={(e) =>
                            updateViewSetting(
                              activeView,
                              "showClosedProjects",
                              e.target.value,
                            )
                          }
                          className="bg-zinc-100 dark:bg-[#2c2d30] border border-black/[0.08] dark:border-transparent dark:hover:border-white/10 rounded-md pl-2.5 pr-6 py-1 text-[12px] text-zinc-900 dark:text-white outline-none h-[26px] w-[130px] appearance-none cursor-pointer"
                        >
                          <option value="all">All</option>
                          <option value="none">None</option>
                        </select>
                        <ChevronDown
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 dark:text-[#8a8f98] pointer-events-none"
                          size={13}
                        />
                      </div>
                    </div>
                  )}

                  {activeView === "timeline" && (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] font-medium text-zinc-600 dark:text-[#8a8f98]">
                          Show project list
                        </span>
                        <input
                          type="checkbox"
                          checked={!!currentViewConfig.showProjectList}
                          onChange={(e) =>
                            updateViewSetting(
                              "timeline",
                              "showProjectList",
                              e.target.checked,
                            )
                          }
                          className="rounded border-zinc-300 dark:border-white/20 bg-zinc-100 dark:bg-white/5 text-[#6e8eeb] checked:bg-[#6e8eeb] focus:ring-0 w-3.5 h-3.5 cursor-pointer transition-colors"
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] font-medium text-zinc-600 dark:text-[#8a8f98]">
                          Show milestones
                        </span>
                        <input
                          type="checkbox"
                          checked={!!currentViewConfig.showMilestones}
                          onChange={(e) =>
                            updateViewSetting(
                              "timeline",
                              "showMilestones",
                              e.target.checked,
                            )
                          }
                          className="rounded border-zinc-300 dark:border-white/20 bg-zinc-100 dark:bg-white/5 text-[#6e8eeb] checked:bg-[#6e8eeb] focus:ring-0 w-3.5 h-3.5 cursor-pointer transition-colors"
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] font-medium text-zinc-600 dark:text-[#8a8f98]">
                          Show dependencies
                        </span>
                        <input
                          type="checkbox"
                          checked={!!currentViewConfig.showDependencies}
                          onChange={(e) =>
                            updateViewSetting(
                              "timeline",
                              "showDependencies",
                              e.target.checked,
                            )
                          }
                          className="rounded border-zinc-300 dark:border-white/20 bg-zinc-100 dark:bg-white/5 text-[#6e8eeb] checked:bg-[#6e8eeb] focus:ring-0 w-3.5 h-3.5 cursor-pointer transition-colors"
                        />
                      </div>
                    </>
                  )}
                </div>

                <div className="px-1 flex flex-col gap-2">
                  <div className="text-[13px] font-medium text-zinc-900 dark:text-[#e8e8e8] mb-0.5">
                    {activeView.charAt(0).toUpperCase() + activeView.slice(1)}{" "}
                    options
                  </div>
                  {activeView === "board" && (
                    <>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[12px] font-medium text-zinc-600 dark:text-[#8a8f98]">
                          Show empty columns
                        </span>
                        <button
                          onClick={() =>
                            updateViewSetting(
                              "board",
                              "showEmptyColumns",
                              !currentViewConfig.showEmptyColumns,
                            )
                          }
                          className={`w-7 h-4 rounded-full transition-colors flex items-center px-[2px] ${
                            currentViewConfig.showEmptyColumns
                              ? "bg-zinc-900 dark:bg-white/40"
                              : "bg-zinc-200 dark:bg-white/10"
                          }`}
                        >
                          <div
                            className={`w-3 h-3 rounded-full transition-transform ${
                              currentViewConfig.showEmptyColumns
                                ? "translate-x-3 bg-white"
                                : "translate-x-0 bg-zinc-400 dark:bg-white"
                            }`}
                          />
                        </button>
                      </div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[12px] font-medium text-zinc-600 dark:text-[#8a8f98]">
                          Column backgrounds
                        </span>
                        <button
                          onClick={() =>
                            updateViewSetting(
                              "board",
                              "showColumnBackgrounds",
                              !currentViewConfig.showColumnBackgrounds,
                            )
                          }
                          className={`w-7 h-4 rounded-full transition-colors flex items-center px-[2px] ${
                            currentViewConfig.showColumnBackgrounds
                              ? "bg-zinc-900 dark:bg-white/40"
                              : "bg-zinc-200 dark:bg-white/10"
                          }`}
                        >
                          <div
                            className={`w-3 h-3 rounded-full transition-transform ${
                              currentViewConfig.showColumnBackgrounds
                                ? "translate-x-3 bg-white"
                                : "translate-x-0 bg-zinc-400 dark:bg-white"
                            }`}
                          />
                        </button>
                      </div>
                    </>
                  )}
                  <div className="text-[12px] font-medium text-zinc-600 dark:text-[#8a8f98] mb-1.5">
                    Display properties
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(currentViewConfig.properties || {}).map(
                      ([propKey, isChecked]) => (
                        <button
                          key={propKey}
                          onClick={() => toggleProperty(activeView, propKey)}
                          className={`px-3 py-1 text-[11px] rounded-full transition-colors font-medium border ${
                            isChecked
                              ? "bg-zinc-900 text-white dark:bg-white dark:text-black border-transparent shadow-sm"
                              : "bg-transparent text-zinc-600 dark:text-[#8a8f98] border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 hover:text-zinc-900 dark:hover:text-[#e8e8e8]"
                          }`}
                        >
                          {propKey
                            .replace(/([A-Z])/g, " $1")
                            .replace(/^./, (str) => str.toUpperCase())
                            .replace(/_/g, " ")}
                        </button>
                      ),
                    )}
                  </div>
                </div>

                {isNonDefaultDisplay && (
                  <div className="flex items-center justify-between pt-3 mt-3 border-t border-black/[0.06] dark:border-white/5">
                    <button
                      onClick={resetToDefaults}
                      className="text-[12px] font-medium text-zinc-500 dark:text-[#8a8f98] hover:text-zinc-900 dark:hover:text-[#e8e8e8] px-1"
                    >
                      Reset
                    </button>
                    <button
                      onClick={() => setWorkspaceDefaultConfig(viewConfig)}
                      className="text-[12px] font-medium text-[#6e8eeb] hover:text-[#84a1f5] px-1"
                    >
                      Set default for everyone
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {activeFilterCount > 0 && (
        <div className="flex items-center flex-wrap gap-1.5 text-[11.5px] animate-in fade-in duration-150">
          <span className="text-zinc-400 dark:text-[#8a8f98] text-[11px] font-medium mr-1">
            Filtered by:
          </span>
          {searchQuery?.trim() && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.08] text-zinc-800 dark:text-zinc-200 border border-black/[0.06] dark:border-white/10">
              <span className="text-zinc-400 dark:text-[#8a8f98] font-medium">Search:</span>
              <span className="font-semibold truncate max-w-[140px]">"{searchQuery}"</span>
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="p-0.5 hover:bg-black/10 dark:hover:bg-white/15 rounded-full cursor-pointer text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
                title="Clear search"
              >
                <X size={11} />
              </button>
            </span>
          )}
          {activeFilters?.advanced?.trim() && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#3b82f6]/10 text-[#3b82f6] dark:text-[#60a5fa] border border-[#3b82f6]/20">
              <span className="font-medium opacity-80">Advanced:</span>
              <span className="font-semibold font-mono truncate max-w-[180px]">
                {activeFilters.advanced}
              </span>
              <button
                type="button"
                onClick={() =>
                  setActiveFilters((prev) => ({ ...prev, advanced: "" }))
                }
                className="p-0.5 hover:bg-[#3b82f6]/15 rounded-full cursor-pointer transition-colors"
                title="Remove advanced filter"
              >
                <X size={11} />
              </button>
            </span>
          )}
          {Object.entries(activeFilters || {}).flatMap(([catKey, values]) => {
            if (catKey === "advanced" || !Array.isArray(values)) return [];
            const resolveUserLabel = (list, val) =>
              list.find((u) => u.actualValue === String(val))?.user?.name ||
              list.find((u) => u.actualValue === String(val))?.label ||
              val;
            const catNames = {
              status: "Status",
              priority: "Priority",
              lead: "Lead",
              health: "Health",
              label: "Label",
              dates: "Dates",
              members: "Member",
              creator: "Creator",
              lead_team: "Team",
              milestones: "Milestone",
              title_summary: "Title",
              specific_project: "Project",
            };
            return values.map((val) => {
              const displayVal =
                catKey === "lead"
                  ? resolveUserLabel(dynamicLeads, val)
                  : catKey === "members"
                    ? resolveUserLabel(dynamicMembers, val)
                    : catKey === "creator"
                      ? resolveUserLabel(dynamicCreators, val)
                      : String(val);
              return (
                <span
                  key={`${catKey}-${val}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.08] text-zinc-800 dark:text-zinc-200 border border-black/[0.06] dark:border-white/10"
                >
                  <span className="text-zinc-400 dark:text-[#8a8f98] font-medium">
                    {catNames[catKey] || catKey}:
                  </span>
                  <span className="font-semibold truncate max-w-[140px]">
                    {displayVal}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleFilter(catKey, val)}
                    className="p-0.5 hover:bg-black/10 dark:hover:bg-white/15 rounded-full cursor-pointer text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
                    title="Remove filter"
                  >
                    <X size={11} />
                  </button>
                </span>
              );
            });
          })}
          <button
            type="button"
            onClick={clearAllProjectFilters}
            className="text-zinc-500 hover:text-rose-500 dark:text-[#8a8f98] dark:hover:text-rose-400 ml-1 text-[11px] font-medium cursor-pointer transition-colors"
          >
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}
