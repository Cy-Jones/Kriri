import { useState, useEffect, useMemo, useCallback, startTransition } from "react";
import { viewStateStore } from "../lib/viewStateStore";
import { normalizeProjectStatus } from "../lib/projectStatuses";
import { matchesAdvancedQuery, getTodayStartMs } from "../lib/filterQueries";

export const DEFAULT_VIEW_CONFIG = {
  activeView: "list",
  list: {
    grouping: "none",
    ordering: "manual",
    orderDirection: "asc",
    showClosedProjects: "all",
    properties: {
      id: true,
      health: true,
      priority: true,
      lead: true,
      due_date: true,
      issues: true,
      progress: true,
      status: false,
      members: false,
      start_date: false,
      labels: false,
      milestones: true,
      dependencies: true,
      summary: false,
    },
  },
  board: {
    columnsGrouping: "status",
    rowsSubgrouping: "none",
    ordering: "manual",
    showClosedProjects: "all",
    showEmptyColumns: true,
    showColumnBackgrounds: false,
    properties: {
      id: true,
      status: true,
      priority: true,
      health: true,
      lead: true,
      members: true,
      due_date: true,
      progress: true,
      labels: true,
    },
  },
  timeline: {
    grouping: "none",
    ordering: "start_date",
    showClosedProjects: "all",
    zoom: "Quarter",
    showProjectList: true,
    showWeekNumbers: true,
    showMilestones: true,
    showDependencies: true,
    properties: {
      id: true,
      status: true,
      priority: true,
      health: true,
      lead: true,
      due_date: true,
      progress: true,
    },
  },
};

export const STORAGE_KEY_CONFIG = "kriri_project_view_config";

export const loadViewConfig = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_CONFIG);
    if (!saved) return DEFAULT_VIEW_CONFIG;
    const parsed = JSON.parse(saved);
    return {
      activeView: parsed?.activeView || "list",
      list: {
        ...DEFAULT_VIEW_CONFIG.list,
        ...(parsed?.list || {}),
        properties: {
          ...DEFAULT_VIEW_CONFIG.list.properties,
          ...(parsed?.list?.properties || {}),
        },
      },
      board: {
        ...DEFAULT_VIEW_CONFIG.board,
        ...(parsed?.board || {}),
        properties: {
          ...DEFAULT_VIEW_CONFIG.board.properties,
          ...(parsed?.board?.properties || {}),
        },
      },
      timeline: {
        ...DEFAULT_VIEW_CONFIG.timeline,
        ...(parsed?.timeline || {}),
        properties: {
          ...DEFAULT_VIEW_CONFIG.timeline.properties,
          ...(parsed?.timeline?.properties || {}),
        },
      },
    };
  } catch {
    return DEFAULT_VIEW_CONFIG;
  }
};

export function useProjectFilters(projects) {
  const [searchQuery, setSearchQueryState] = useState(() => {
    return viewStateStore.getProjectsView().searchQuery || "";
  });
  const setSearchQuery = useCallback((val) => {
    setSearchQueryState((prev) => {
      const next = typeof val === "function" ? val(prev) : val;
      viewStateStore.setProjectsView({ searchQuery: next });
      return next;
    });
  }, []);

  const [viewConfig, setViewConfigInternal] = useState(() => {
    const saved = viewStateStore.getProjectsView().viewConfig;
    if (saved) return saved;
    return loadViewConfig();
  });
  const setViewConfig = useCallback((updater) => {
    setViewConfigInternal((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      viewStateStore.setProjectsView({ viewConfig: next, activeView: next?.activeView });
      return next;
    });
  }, []);

  const [workspaceDefaultConfig, setWorkspaceDefaultConfig] =
    useState(DEFAULT_VIEW_CONFIG);

  const [activeFilters, setActiveFiltersInternal] = useState(() => {
    const saved = viewStateStore.getProjectsView().activeFilters;
    if (saved) return saved;
    return {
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
    };
  });

  const setActiveFilters = useCallback((updater) => {
    setActiveFiltersInternal((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      viewStateStore.setProjectsView({ activeFilters: next });
      return next;
    });
  }, []);

  const toggleFilter = (category, value) => {
    setActiveFilters((prev) => {
      const current = prev[category] || [];
      const updated = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      return { ...prev, [category]: updated };
    });
  };

  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [activeFilterMenu, setActiveFilterMenu] = useState(null);
  const [activeNestedFilterMenu, setActiveNestedFilterMenu] = useState(null);
  const [isCustomDateModalOpen, setIsCustomDateModalOpen] = useState(false);
  const [customDateCategory, setCustomDateCategory] = useState("");
  const [customDateMode, setCustomDateMode] = useState("Quarter");
  const [customDateSelection, setCustomDateSelection] = useState("");
  const [customDateMonthOffset, setCustomDateMonthOffset] = useState(0);
  const [customDateModifier, setCustomDateModifier] = useState("on");
  const [customDateSearch, setCustomDateSearch] = useState("");
  const [labelSearchTerm, setLabelSearchTerm] = useState("");
  const [filterSearchTerm, setFilterSearchTerm] = useState("");
  const [isDisplayOptionsOpen, setIsDisplayOptionsOpen] = useState(false);
  const [isWorkspaceOpen, setIsWorkspaceOpen] = useState(false);
  const [selectedWorkspace, setSelectedWorkspace] = useState("KRIRI Workspace");
  const [collapsedGroups, setCollapsedGroups] = useState({});

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(viewConfig));
    } catch (err) {
      console.warn("Could not save view config to localStorage:", err);
    }
  }, [viewConfig]);

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = p.name?.toLowerCase().includes(query);
        const matchesDesc = p.description?.toLowerCase().includes(query);
        const matchesLead = p.lead?.name?.toLowerCase().includes(query);
        const matchesLabels = p.labels?.some((l) =>
          l.toLowerCase().includes(query),
        );
        if (!matchesName && !matchesDesc && !matchesLead && !matchesLabels)
          return false;
      }

      if (
        activeFilters.status.length > 0 &&
        !activeFilters.status.includes(normalizeProjectStatus(p.status))
      )
        return false;
      if (
        activeFilters.priority.length > 0 &&
        !activeFilters.priority.includes(p.priority || "No priority")
      )
        return false;
      if (
        activeFilters.health.length > 0 &&
        !activeFilters.health.includes(p.health)
      )
        return false;
      if (
        activeFilters.lead.length > 0 &&
        (!p.lead ||
          !activeFilters.lead.some(
            (val) =>
              (p.lead.id != null && String(p.lead.id) === String(val)) ||
              (p.lead.email && p.lead.email.toLowerCase() === String(val).toLowerCase()) ||
              (p.lead.username && p.lead.username.toLowerCase() === String(val).toLowerCase()) ||
              p.lead.name === val
          ))
      )
        return false;

      if (
        activeFilters.label &&
        activeFilters.label.length > 0 &&
        (!p.labels || !p.labels.some((l) => activeFilters.label.includes(l)))
      )
        return false;

      if (
        activeFilters.dates.length > 0 &&
        !activeFilters.dates.some(
          (year) => p.start_date?.includes(year) || p.due_date?.includes(year),
        )
      )
        return false;

      if (
        activeFilters.members.length > 0 &&
        (!p.members ||
          !p.members.some((m) =>
            activeFilters.members.some(
              (val) =>
                (m.id != null && String(m.id) === String(val)) ||
                (m.email && m.email.toLowerCase() === String(val).toLowerCase()) ||
                (m.username && m.username.toLowerCase() === String(val).toLowerCase()) ||
                m.name === val
            )
          ))
      )
        return false;

      if (
        activeFilters.creator.length > 0 &&
        (!p.creator ||
          !activeFilters.creator.some(
            (val) =>
              (p.creator.id != null && String(p.creator.id) === String(val)) ||
              (p.creator.email && p.creator.email.toLowerCase() === String(val).toLowerCase()) ||
              (p.creator.username && p.creator.username.toLowerCase() === String(val).toLowerCase()) ||
              p.creator.name === val
          ))
      )
        return false;

      if (
        activeFilters.lead_team.length > 0 &&
        (!p.lead_team || !activeFilters.lead_team.includes(p.lead_team))
      )
        return false;

      if (
        activeFilters.milestones.length > 0 &&
        (!p.milestones ||
          !p.milestones.some((m) => activeFilters.milestones.includes(m.name)))
      )
        return false;

      if (
        activeFilters.title_summary.length > 0 &&
        !activeFilters.title_summary.some(
          (term) => p.name?.includes(term) || p.description?.includes(term),
        )
      )
        return false;

      if (
        activeFilters.specific_project.length > 0 &&
        !activeFilters.specific_project.includes(p.name)
      )
        return false;

      if (activeFilters.advanced && activeFilters.advanced.trim() !== "") {
        const todayStart = getTodayStartMs();
        const matchedAdv = matchesAdvancedQuery(activeFilters.advanced, p, {
          isClosed: (proj) => {
            const st = normalizeProjectStatus(proj.status);
            return st === "Completed" || st === "Canceled";
          },
          isOverdue: (proj) => {
            const st = normalizeProjectStatus(proj.status);
            if (st === "Completed" || st === "Canceled" || !proj.due_date) return false;
            return new Date(proj.due_date).getTime() < todayStart;
          },
          getStatus: (proj) => normalizeProjectStatus(proj.status),
          getPriority: (proj) => proj.priority || "No priority",
          getHealth: (proj) => proj.health || "",
          getLead: (proj) => proj.lead,
          getCreator: (proj) => proj.creator,
          getProject: (proj) => [proj.name, proj.identifier].filter(Boolean).join(" "),
          getLabels: (proj) => proj.labels || [],
          getTextFields: (proj) => [proj.name, proj.description, proj.short_summary, proj.identifier],
        });
        if (!matchedAdv) return false;
      }

      const closedOption =
        viewConfig[viewConfig.activeView]?.showClosedProjects || "all";
      const normStatus = normalizeProjectStatus(p.status);
      if (
        closedOption === "none" &&
        (normStatus === "Completed" || normStatus === "Canceled")
      ) {
        return false;
      }

      return true;
    });
  }, [
    projects,
    searchQuery,
    activeFilters,
    viewConfig[viewConfig.activeView]?.showClosedProjects,
  ]);

  const groupProjects = useCallback((items, groupingDimension) => {
    if (!groupingDimension || groupingDimension === "none") {
      return { "All Projects": items };
    }

    const groups = {};
    items.forEach((project) => {
      let key = "Unassigned";
      if (groupingDimension === "status") key = normalizeProjectStatus(project.status);
      else if (groupingDimension === "priority")
        key = project.priority || "No priority";
      else if (groupingDimension === "health")
        key = project.health || "No updates";
      else if (groupingDimension === "lead")
        key = project.lead?.name || "Unassigned";
      else if (groupingDimension === "labels") {
        if (project.labels && project.labels.length > 0)
          key = project.labels[0];
        else key = "No Labels";
      }

      if (!groups[key]) groups[key] = [];
      groups[key].push(project);
    });

    return groups;
  }, []);

  const sortProjects = useCallback((items, orderingKey, orderDir = "asc") => {
    return [...items].sort((a, b) => {
      let valA = a[orderingKey] ?? a.position ?? 0;
      let valB = b[orderingKey] ?? b.position ?? 0;

      if (orderingKey === "manual") {
        valA = a.position ?? 0;
        valB = b.position ?? 0;
      } else if (orderingKey === "priority") {
        const pMap = {
          Urgent: 4,
          High: 3,
          Medium: 2,
          Low: 1,
          "No priority": 0,
        };
        valA = pMap[a.priority] ?? 0;
        valB = pMap[b.priority] ?? 0;
      } else if (orderingKey === "name") {
        valA = (a.name || "").toLowerCase();
        valB = (b.name || "").toLowerCase();
      }

      if (valA < valB) return orderDir === "asc" ? -1 : 1;
      if (valA > valB) return orderDir === "asc" ? 1 : -1;
      return 0;
    });
  }, []);

  const setActiveView = useCallback((view) => {
    startTransition(() => {
      setViewConfig((prev) => ({ ...prev, activeView: view }));
    });
  }, [setViewConfig]);

  const updateViewSetting = useCallback((view, key, val) => {
    startTransition(() => {
      setViewConfig((prev) => ({
        ...prev,
        [view]: {
          ...prev[view],
          [key]: val,
        },
      }));
    });
  }, [setViewConfig]);

  const toggleProperty = useCallback((view, propKey) => {
    startTransition(() => {
      setViewConfig((prev) => ({
        ...prev,
        [view]: {
          ...prev[view],
          properties: {
            ...prev[view].properties,
            [propKey]: !prev[view].properties[propKey],
          },
        },
      }));
    });
  }, [setViewConfig]);

  const toggleGroupCollapse = useCallback((groupKey) => {
    startTransition(() => {
      setCollapsedGroups((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }));
    });
  }, []);

  const resetToDefaults = () => {
    setViewConfig(DEFAULT_VIEW_CONFIG);
    localStorage.removeItem(STORAGE_KEY_CONFIG);
  };

  return {
    searchQuery,
    setSearchQuery,
    viewConfig,
    setViewConfig,
    workspaceDefaultConfig,
    setWorkspaceDefaultConfig,
    activeFilters,
    setActiveFilters,
    toggleFilter,
    isFilterOpen,
    setIsFilterOpen,
    activeFilterMenu,
    setActiveFilterMenu,
    activeNestedFilterMenu,
    setActiveNestedFilterMenu,
    isCustomDateModalOpen,
    setIsCustomDateModalOpen,
    customDateCategory,
    setCustomDateCategory,
    customDateMode,
    setCustomDateMode,
    customDateSelection,
    setCustomDateSelection,
    customDateMonthOffset,
    setCustomDateMonthOffset,
    customDateModifier,
    setCustomDateModifier,
    customDateSearch,
    setCustomDateSearch,
    labelSearchTerm,
    setLabelSearchTerm,
    filterSearchTerm,
    setFilterSearchTerm,
    isDisplayOptionsOpen,
    setIsDisplayOptionsOpen,
    isWorkspaceOpen,
    setIsWorkspaceOpen,
    selectedWorkspace,
    setSelectedWorkspace,
    collapsedGroups,
    setCollapsedGroups,
    toggleGroupCollapse,
    filteredProjects,
    groupProjects,
    sortProjects,
    setActiveView,
    updateViewSetting,
    toggleProperty,
    resetToDefaults,
  };
}
