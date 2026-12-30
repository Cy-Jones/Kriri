import { useState, useEffect, useRef, Suspense, lazy, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { ContextualRouteSkeleton } from "../components/skeletons/PageSkeletons";
import {
  RiAddFill,
  RiBuildingLine,
  RiChat3Line,
  RiChatSmile3Fill,
  RiCheckboxCircleLine,
  RiCheckboxMultipleLine,
  RiEditBoxLine,
  RiFolderLine,
  RiFolderOpenLine,
  RiGroupLine,
  RiGuideLine,
  RiHome5Line,
  RiHome7Fill,
  RiInboxLine,
  RiLineChartLine,
  RiLogoutBoxRLine,
  RiMoonLine,
  RiPushpinLine,
  RiSettings4Line,
  RiSunLine,
} from "@remixicon/react";
import { Button as AriaButton } from "react-aria-components";
import { DashboardSidebar } from "../components/application/dashboard/dashboard-sidebar";
import { DashboardUserMenu } from "../components/application/dashboard/dashboard-user-menu";
import { DashboardHelpMenu } from "../components/application/dashboard/dashboard-help-menu";
import { cx } from "../utils/cx";
import ActionTooltip from "../components/ActionTooltip";
import WorkspaceGlobalShortcuts from "../components/WorkspaceGlobalShortcuts";
import { useTheme } from "../contexts/ThemeContext";
import {
  useUser,
  useClerk,
  useAuth,
  OrganizationSwitcher,
  useOrganization,
  useOrganizationList,
} from "@clerk/react";
import { updateClerkLocalization } from "../lib/clerkLocalization";
import { api, setClerkTokenGetter, clearUserSessionData, setActiveWorkspaceId } from "../lib/api";
const AIAssistantModal = lazy(() => import("../components/ai/AIAssistantModal"));
const ContactModal = lazy(() => import("../components/ContactModal"));
const ChangelogModal = lazy(() => import("../components/ChangelogModal"));
import { dataStore, useProjectsStore, useTasksStore } from "../lib/dataStore";
import { clearActiveThemeStorage } from "../lib/userTheme";
import { openPreferencesModal } from "../lib/userPreferences";
import posthog, { trackPageView } from "../lib/posthog";
import { playUiSound } from "../lib/sound";
import { useWorkspaceRole } from "../hooks/useWorkspaceRole";

/** Whether the current viewport width falls in the md..lg tablet band. */
function isTabletViewport() {
  return typeof window !== "undefined" && window.innerWidth >= 768 && window.innerWidth < 1024;
}

/** Storage key for sidebar rail state, scoped separately for tablet vs desktop. */
function getSidebarStorageKey(isTablet) {
  return isTablet ? "kriri_tablet_sidebar_collapsed" : "kriri_sidebar_collapsed";
}

/** Read initial/breakpoint sidebar collapsed preference (tablets default collapsed). */
function readSidebarCollapsedPref(isTablet) {
  if (typeof window === "undefined") return false;
  try {
    const saved = localStorage.getItem(getSidebarStorageKey(isTablet));
    if (saved !== null) return saved === "true";
  } catch {
    // ignore storage access errors
  }
  return isTablet;
}

export default function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useUser();
  const { getToken } = useAuth();
  const { signOut } = useClerk();
  const { theme, effectiveTheme, toggleTheme } = useTheme();

  const profileThemeLabel =
    theme === "custom"
      ? effectiveTheme === "dark"
        ? "Theme: Custom (Dark)"
        : "Theme: Custom (Light)"
      : effectiveTheme === "dark"
      ? "Theme: Dark Mode"
      : "Theme: Light Mode";
  const { organization, membership } = useOrganization();
  const {
    role: workspaceRole,
    isGuest,
    isViewer,
    isReadOnly,
    canManageIssues,
    canManageProjects,
    canViewAnalytics,
    canViewTeam,
    canUseAIReadOnly,
    canViewWorkspaceSettings,
  } = useWorkspaceRole();

  const [optimisticPath, setOptimisticPath] = useState(null);
  const activePath = optimisticPath || location.pathname;

  // Clear optimistic path during render when location catches up, preventing an extra post-commit re-render
  if (optimisticPath && location.pathname === optimisticPath) {
    setOptimisticPath(null);
  }

  const [memberCount, setMemberCount] = useState(() => {
    if (typeof organization?.membersCount === "number") return organization.membersCount;
    return 1;
  });

  useEffect(() => {
    if (!organization?.id || !canViewTeam) {
      document.documentElement.removeAttribute("data-sole-member");
      return;
    }

    let isMounted = true;
    const fetchMemberCount = async () => {
      try {
        const cached = api.getCached(`/workspaces/${organization.id}/members`);
        if (Array.isArray(cached) && cached.length > 0) {
          if (isMounted) setMemberCount(cached.length);
        }
        const data = await api.get(`/workspaces/${organization.id}/members`);
        if (Array.isArray(data) && isMounted) {
          setMemberCount(data.length);
        }
      } catch {
        if (typeof organization?.membersCount === "number" && isMounted) {
          setMemberCount(organization.membersCount);
        }
      }
    };

    fetchMemberCount();
    return () => {
      isMounted = false;
    };
  }, [organization?.id, organization?.membersCount, canViewTeam]);

  const rawRole = (membership?.role || "").toLowerCase();
  const isOwner = rawRole.includes("owner") || rawRole === "org:admin";
  const isAdmin = rawRole.includes("admin");
  const isSoleOwner = isOwner && memberCount <= 1;

  useEffect(() => {
    if (isSoleOwner) {
      document.documentElement.setAttribute("data-sole-member", "true");
    } else {
      document.documentElement.removeAttribute("data-sole-member");
      return;
    }

    const hideSoleMemberTransfer = () => {
      if (
        document.getElementsByClassName("cl-modalContent").length === 0 &&
        document.getElementsByClassName("cl-organizationProfile-root").length === 0
      ) {
        return;
      }
      const elements = document.querySelectorAll(
        '.cl-modalContent [data-localization-key*="leaveOrganization"], .cl-organizationProfile-root [data-localization-key*="leaveOrganization"]'
      );
      elements.forEach((el) => {
        const section = el.closest(".cl-profileSection, [class*='profileSection__organizationDanger'], [class*='profileSection']");
        if (section && section.style.display !== "none") {
          section.style.display = "none";
        }
      });
    };

    const observer = new MutationObserver(hideSoleMemberTransfer);
    observer.observe(document.body, { childList: true, subtree: true });
    hideSoleMemberTransfer();

    return () => {
      observer.disconnect();
    };
  }, [isSoleOwner]);

  useEffect(() => {
    if (!organization) return;
    const wsName = organization.name || "Software Development";

    if (isOwner) {
      if (memberCount > 1) {
        updateClerkLocalization({
          organizationProfile: {
            profilePage: {
              dangerSection: {
                leaveOrganization: {
                  title: `Transfer Ownership of "${wsName}"`,
                  messageLine1: `Notice: You are the Owner & Administrator of "${wsName}". You cannot leave this workspace without transferring ownership. Please select a team member in Settings > Profile > Workspace Access to take over ownership before leaving.`,
                  messageLine2: `This action will permanently revoke your access to ${wsName}.`,
                  actionDescription: `Type "${wsName}" below to continue.`,
                },
              },
            },
          },
        });
      }
    } else if (isAdmin) {
      updateClerkLocalization({
        organizationProfile: {
          profilePage: {
            dangerSection: {
              leaveOrganization: {
                title: `Leave "${wsName}" as Administrator?`,
                messageLine1: `Notice: You are an Administrator of "${wsName}". Leaving will immediately revoke your management privileges over team members, workspace settings, integrations, and private boards.`,
                messageLine2: `This action will permanently revoke your access to ${wsName}.`,
                actionDescription: `Type "${wsName}" below to continue.`,
              },
            },
          },
        },
      });
    } else {
      updateClerkLocalization({
        organizationProfile: {
          profilePage: {
            dangerSection: {
              leaveOrganization: {
                title: `Leave "${wsName}"?`,
                messageLine1: `Are you sure you want to remove yourself from "${wsName}"? You will immediately lose access to all projects, tasks, issues, and discussions within this workspace.`,
                messageLine2: `This action is permanent and irreversible.`,
                actionDescription: `Type "${wsName}" below to continue.`,
              },
            },
          },
        },
      });
    }
  }, [organization?.name, isOwner, isAdmin, memberCount]);

  useEffect(() => {
    if (getToken) {
      const scope = `${user?.id || "anon"}:${organization?.id || "personal"}`;
      setClerkTokenGetter(getToken, scope);
    }
  }, [getToken, user?.id, organization?.id]);

  useEffect(() => {
    if (location.pathname && !location.pathname.startsWith("/settings")) {
      sessionStorage.setItem("kriri-last-workspace-path", location.pathname + location.search);
    }
  }, [location.pathname, location.search]);

  // Session start redirect to user's configured startup view
  useEffect(() => {
    const sessionActive = sessionStorage.getItem("kriri-session-active");
    if (!sessionActive) {
      sessionStorage.setItem("kriri-session-active", "true");
      const behavior = localStorage.getItem("kriri-start-page-behavior") || "default_view";
      const lastPage = localStorage.getItem("kriri-last-visited-page");
      if (behavior === "last_visited" && lastPage && lastPage !== "/" && !lastPage.startsWith("/login")) {
        navigate(lastPage, { replace: true });
        return;
      }
      const startupView = localStorage.getItem("kriri-default-view") || "dashboard";
      if (startupView !== "dashboard" && (location.pathname === "/dashboard" || location.pathname === "/")) {
        navigate(`/${startupView}`, { replace: true });
      }
    }
  }, [navigate, location.pathname]);

  // Track last visited page for start-page behavior
  useEffect(() => {
    if (location.pathname && !location.pathname.startsWith("/login")) {
      localStorage.setItem("kriri-last-visited-page", location.pathname + location.search);
    }
  }, [location.pathname, location.search]);

  // Global handler for Open External Links in New Tab
  useEffect(() => {
    const handleGlobalLinkClick = (e) => {
      const anchor = e.target.closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (href && (href.startsWith("http://") || href.startsWith("https://"))) {
        const isExternal = !href.startsWith(window.location.origin);
        if (isExternal && localStorage.getItem("kriri-open-links-new-tab") === "true") {
          anchor.setAttribute("target", "_blank");
          anchor.setAttribute("rel", "noopener noreferrer");
        }
      }
    };
    document.addEventListener("click", handleGlobalLinkClick, { capture: true });
    return () => document.removeEventListener("click", handleGlobalLinkClick, { capture: true });
  }, []);
  const { userMemberships, isLoaded: isOrgListLoaded } = useOrganizationList({
    userMemberships: true,
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAIAssistantOpen, setIsAIAssistantOpen] = useState(false);
  const [selectedConversationId, setSelectedConversationId] = useState(null);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [isChangelogOpen, setIsChangelogOpen] = useState(false);
  const [selectedRelease, setSelectedRelease] = useState(null);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [agentConversations, setAgentConversations] = useState([]);
  const [pinnedChatIds, setPinnedChatIds] = useState([]);
  const agentScopeRef = useRef(null);
  const currentOrgRef = useRef(null);

  // Auto-collapse sidebar on tablet viewports (768px <= width < 1024px)
  const lastTabletViewportRef = useRef(isTabletViewport());
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() =>
    readSidebarCollapsedPref(isTabletViewport()),
  );

  const toggleSidebar = useCallback(() => {
    playUiSound("toggle");
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(getSidebarStorageKey(isTabletViewport()), String(next));
      } catch (e) {
        // ignore
      }
      return next;
    });
  }, []);

  const openMobileNav = useCallback(() => setIsMobileNavOpen(true), []);
  const outletContext = useMemo(
    () => ({
      isSidebarCollapsed,
      toggleSidebar,
      openMobileNav,
    }),
    [isSidebarCollapsed, toggleSidebar, openMobileNav]
  );

  useEffect(() => {
    const handleResize = () => {
      const nextIsTablet = isTabletViewport();
      if (nextIsTablet !== lastTabletViewportRef.current) {
        lastTabletViewportRef.current = nextIsTablet;
        setIsSidebarCollapsed(readSidebarCollapsedPref(nextIsTablet));
      }
      if (typeof window !== "undefined" && window.innerWidth >= 768) {
        setIsMobileNavOpen(false);
      }
    };
    const handleOpenNav = () => setIsMobileNavOpen(true);
    const handleOpenAI = () => setIsAIAssistantOpen(true);
    const handleKeydown = (e) => {
      if (e.key === "Escape" && !e.defaultPrevented) {
        setIsMobileNavOpen((prev) => (prev ? false : prev));
      }
    };
    window.addEventListener("resize", handleResize);
    window.addEventListener("open-mobile-nav", handleOpenNav);
    window.addEventListener("open-ai-assistant", handleOpenAI);
    window.addEventListener("keydown", handleKeydown);
    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("open-mobile-nav", handleOpenNav);
      window.removeEventListener("open-ai-assistant", handleOpenAI);
      window.removeEventListener("keydown", handleKeydown);
    };
  }, []);

  const [sidebarSearchQuery, setSidebarSearchQuery] = useState("");
  const { projects: storeProjects, fetchProjects, projectsLoaded } = useProjectsStore();
  const { tasks: storeTasks, fetchTasks, tasksLoaded } = useTasksStore();
  const dataScopeKey = organization?.id
    ? `${organization.id}_${user?.id || "guest"}`
    : user?.id || "personal";
  const lastFetchedScopeRef = useRef(null);
  const isAuditMock =
    typeof window !== "undefined" &&
    import.meta.env.DEV &&
    (Boolean(window.__AUDIT_MOCK_AUTH__) || window.localStorage.getItem("audit_mock_auth") === "true");

  useEffect(() => {
    if (!user?.id && !isAuditMock) return;
    if (lastFetchedScopeRef.current === dataScopeKey && projectsLoaded && tasksLoaded) return;
    const timer = setTimeout(() => {
      lastFetchedScopeRef.current = dataScopeKey;
      fetchProjects(dataScopeKey).catch(() => {});
      fetchTasks(dataScopeKey).catch(() => {});
    }, 120);
    return () => clearTimeout(timer);
  }, [user?.id, organization?.id, isAuditMock, dataScopeKey, projectsLoaded, tasksLoaded, fetchProjects, fetchTasks]);

  const handleSidebarSearchOpen = useCallback(() => {
    if (lastFetchedScopeRef.current !== dataScopeKey || !projectsLoaded) {
      fetchProjects(dataScopeKey).catch(() => {});
    }
    if (lastFetchedScopeRef.current !== dataScopeKey || !tasksLoaded) {
      fetchTasks(dataScopeKey).catch(() => {});
    }
    lastFetchedScopeRef.current = dataScopeKey;
  }, [dataScopeKey, fetchProjects, fetchTasks, projectsLoaded, tasksLoaded]);

  const agentScopeKey = user?.id ? `${organization?.id || "personal"}_${user.id}` : null;

  useEffect(() => {
    if (agentScopeRef.current !== agentScopeKey) {
      agentScopeRef.current = agentScopeKey;
      setAgentConversations([]);
      if (agentScopeKey) {
        try {
          const saved = localStorage.getItem(`kriri_pinned_chats_${agentScopeKey}`);
          setPinnedChatIds(saved ? JSON.parse(saved) : []);
        } catch {
          setPinnedChatIds([]);
        }
      } else {
        setPinnedChatIds([]);
      }
    }
  }, [agentScopeKey]);

  const refreshAgentConversations = useCallback(async () => {
    if (!canUseAIReadOnly || !user?.id || !agentScopeKey) {
      setAgentConversations([]);
      setPinnedChatIds([]);
      return;
    }
    const reqScope = agentScopeKey;
    try {
      const data = await api.get("/ai/conversations", { noCache: true });
      if (agentScopeRef.current !== reqScope) return;
      const list = Array.isArray(data) ? data : data?.data || [];
      setAgentConversations(list);
      const saved = localStorage.getItem(`kriri_pinned_chats_${reqScope}`);
      setPinnedChatIds(saved ? JSON.parse(saved) : []);
    } catch {
      if (agentScopeRef.current !== reqScope) return;
      setAgentConversations([]);
    }
  }, [canUseAIReadOnly, user?.id, agentScopeKey]);

  useEffect(() => {
    refreshAgentConversations();
  }, [refreshAgentConversations, organization?.id]);

  useEffect(() => {
    const handleConvSync = () => refreshAgentConversations();
    window.addEventListener("kriri-agent-conversations-changed", handleConvSync);
    window.addEventListener("storage", handleConvSync);
    return () => {
      window.removeEventListener("kriri-agent-conversations-changed", handleConvSync);
      window.removeEventListener("storage", handleConvSync);
    };
  }, [refreshAgentConversations]);

  const handleFastNav = useCallback((path, e) => {
    if (e && e.button !== 0) return;
    if (e && (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) return;
    setIsMobileNavOpen(false);
    setOptimisticPath(path);
    navigate(path);
  }, [navigate]);

  const prevPathRef = useRef(location.pathname);

  useEffect(() => {
    if (prevPathRef.current !== location.pathname) {
      prevPathRef.current = location.pathname;
      setIsMobileNavOpen(false);
    }
  }, [location.pathname]);

  // Note: avoid `document.body.style.overflow = "hidden"` on mobile — iOS Safari 26
  // responds to body scroll lock by painting opaque black bars over the Dynamic Island
  // and bottom Liquid Glass toolbar. Touch-scroll behind the drawer is blocked on the
  // backdrop overlay via `touch-none overscroll-none` instead.

  const handleToggleAgentModal = useCallback(
    () => setIsAIAssistantOpen((prev) => !prev),
    [],
  );

  useEffect(() => {
    // Only record that onboarding was completed if user explicitly has onboarded metadata or an active org membership
    if (user?.id && (user?.unsafeMetadata?.onboarded || (userMemberships?.data && userMemberships.data.length > 0))) {
      localStorage.setItem(`kriri_onboarded_${user.id}`, "true");
      localStorage.setItem("kriri_has_onboarded", "true");
    }
  }, [user?.id, user?.unsafeMetadata?.onboarded, userMemberships?.data]);

  useEffect(() => {
    // If the user has completed onboarding, they should never be kicked back to /onboarding,
    // even if they delete all organization workspaces and fall back to their personal account.
    const hasOnboarded =
      user?.unsafeMetadata?.onboarded ||
      (userMemberships?.data && userMemberships.data.length > 0);

    if (
      !hasOnboarded &&
      isOrgListLoaded &&
      userMemberships &&
      !userMemberships.isLoading &&
      userMemberships.data !== undefined &&
      userMemberships.data.length === 0 &&
      location.pathname !== "/onboarding"
    ) {
      navigate("/onboarding", { replace: true });
    }
  }, [
    isOrgListLoaded,
    userMemberships?.isLoading,
    userMemberships?.data,
    location.pathname,
    navigate,
    user?.id,
    user?.unsafeMetadata?.onboarded,
  ]);

  useEffect(() => {
    if (user?.id) {
      const storedLastUser = localStorage.getItem("kriri_current_user_id");
      if (storedLastUser && storedLastUser !== user.id) {
        clearUserSessionData();
      }
      localStorage.setItem("kriri_current_user_id", user.id);
    }
  }, [user?.id]);

  useEffect(() => {
    if (user) {
      api
        .post("/auth/sync", {})
        .catch((err) => console.error("Sync error:", err));

      const activeAuthKey = `${user.id}:${organization?.id || "personal"}`;
      if (currentOrgRef.current === null) {
        currentOrgRef.current = activeAuthKey;
        if (organization?.id) {
          setActiveWorkspaceId(organization.id);
        }
      } else if (currentOrgRef.current !== activeAuthKey) {
        currentOrgRef.current = activeAuthKey;
        if (organization?.id) {
          setActiveWorkspaceId(organization.id);
        } else {
          setActiveWorkspaceId(null);
        }
      }
    }
  }, [user?.id, organization?.id]);

  useEffect(() => {
    if (user?.id) {
      posthog.identify(user.id);
      if (user.username) {
        localStorage.setItem("kriri-user-username", user.username);
      }
      if (user.fullName) {
        localStorage.setItem("kriri-user-fullname", user.fullName);
      }
      if (user.imageUrl) {
        localStorage.setItem("kriri-user-avatar", user.imageUrl);
      }
      const email = user.primaryEmailAddress?.emailAddress || user.emailAddresses?.[0]?.emailAddress;
      if (email) {
        localStorage.setItem("kriri-user-email", email);
      }
    }
  }, [user?.id, user?.username, user?.fullName, user?.imageUrl, user?.primaryEmailAddress?.emailAddress]);

  // Route Tracking: Safely track route changes ($pageview) on <Outlet /> transition asynchronously
  useEffect(() => {
    trackPageView(location.pathname, location.search);
  }, [location.pathname, location.search]);

  const isFullViewportRoute =
    location.pathname.startsWith("/inbox") ||
    location.pathname.startsWith("/tasks") ||
    location.pathname.startsWith("/kanban") ||
    location.pathname.startsWith("/agent") ||
    location.pathname.startsWith("/projects/");

  const handleSignOut = () => {
    posthog.capture("logout");
    posthog.reset();
    clearUserSessionData();
    clearActiveThemeStorage();
    signOut(() => navigate("/"));
  };

  const userUsername =
    user?.username ||
    (typeof window !== "undefined" ? localStorage.getItem("kriri-user-username") : null);

  const nameFormat =
    typeof window !== "undefined"
      ? localStorage.getItem("kriri-name-format") || "full"
      : "full";

  const userFullName =
    user?.fullName ||
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    user?.firstName ||
    (typeof window !== "undefined" ? localStorage.getItem("kriri-user-fullname") : null) ||
    "Cyrus Jones";

  const userEmail =
    user?.primaryEmailAddress?.emailAddress ||
    user?.emailAddresses?.[0]?.emailAddress ||
    (typeof window !== "undefined" ? localStorage.getItem("kriri-user-email") : null) ||
    "";

  const displayUserName =
    (nameFormat === "username" && userUsername ? `@${userUsername}` : null) ||
    userFullName;

  const initials = (() => {
    if (user?.firstName && user?.lastName) {
      return (user.firstName[0] + user.lastName[0]).toUpperCase();
    }
    if (userFullName && userFullName !== "Cyrus Jones") {
      const parts = userFullName.trim().split(/\s+/);
      if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
      return parts[0].slice(0, 2).toUpperCase();
    }
    if (user?.firstName) return user.firstName.slice(0, 2).toUpperCase();
    if (userUsername) return userUsername.slice(0, 2).toUpperCase();
    return "CJ";
  })();

  const avatarUrl =
    user?.imageUrl ||
    (typeof window !== "undefined" ? localStorage.getItem("kriri-user-avatar") : null) ||
    null;

  const defaultStartupPath = `/${
    typeof window !== "undefined"
      ? localStorage.getItem("kriri-default-view") || "dashboard"
      : "dashboard"
  }`;

  const agentUrlParams = new URLSearchParams(location.search);
  const activeAgentConvId = agentUrlParams.get("conversationId");
  const isNewAgentQuery = agentUrlParams.get("new") === "1";

  const selectedNavKey = (() => {
    if (activePath === "/dashboard" || activePath.startsWith("/dashboard")) return "/dashboard";
    if (activePath === "/inbox" || activePath.startsWith("/inbox")) return "/inbox";
    if (
      activePath === "/tasks" ||
      activePath.startsWith("/tasks") ||
      activePath === "/issues" ||
      activePath.startsWith("/issues") ||
      activePath === "/kanban"
    ) {
      return "/tasks";
    }
    if (activePath === "/agent" || activePath.startsWith("/agent")) {
      if (isNewAgentQuery || !activeAgentConvId) return "agent-new";
      if (
        activeAgentConvId &&
        agentConversations.some((c) => String(c.id) === String(activeAgentConvId))
      ) {
        return String(activeAgentConvId);
      }
      return "agent";
    }
    if (activePath === "/projects" || activePath.startsWith("/projects")) return "/projects";
    if (activePath === "/analytics" || activePath.startsWith("/analytics")) return "/analytics";
    if (activePath === "/team" || activePath.startsWith("/team")) return "/team";
    if (activePath === "/settings" || activePath.startsWith("/settings")) return "settings";
    return "/dashboard";
  })();

  const primarySidebarItems = [
    {
      key: "/dashboard",
      label: "Dashboard",
      icon: RiHome5Line,
      href: "/dashboard",
      onMouseDown: (e) => handleFastNav("/dashboard", e),
    },
    {
      key: "/inbox",
      label: "Inbox",
      icon: RiInboxLine,
      href: "/inbox",
      onMouseDown: (e) => handleFastNav("/inbox", e),
    },
    {
      key: "/tasks",
      label: "Issues",
      icon: RiCheckboxMultipleLine,
      href: "/tasks",
      onMouseDown: (e) => handleFastNav("/tasks", e),
    },
  ];

  const workspaceSwitcherSlot = user ? (
    <div className="px-0.5 pb-1">
      <OrganizationSwitcher
        hidePersonal={false}
        afterLeaveOrganizationUrl={defaultStartupPath}
        afterSelectOrganizationUrl={defaultStartupPath}
        afterCreateOrganizationUrl={defaultStartupPath}
        afterSelectPersonalUrl={defaultStartupPath}
        appearance={{
          elements: {
            organizationSwitcherTrigger:
              "w-full flex justify-between items-center px-2 py-1.5 bg-background-tertiary-default/80 hover:bg-background-tertiary-default text-text-primary text-[13px] font-medium rounded-xl transition-colors [&_.cl-organizationPreviewMainIdentifier]:!text-text-primary [&_.cl-organizationPreviewSecondaryIdentifier]:!text-text-secondary",
            organizationSwitcherTriggerIcon: "!text-foreground-icon-tertiary w-3 h-3",
          },
        }}
      />
    </div>
  ) : (
    <div className="px-0.5 pb-1">
      <button
        type="button"
        className="w-full flex justify-between items-center px-2 py-1.5 bg-background-tertiary-default/80 hover:bg-background-tertiary-default text-text-primary text-[13px] font-medium rounded-xl transition-colors cl-organizationSwitcherTrigger"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-5 h-5 rounded-[6px] border border-border-button-default bg-background-primary-default flex items-center justify-center text-text-primary cl-avatarBox shrink-0">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          </div>
          <span className="truncate font-medium text-[13px] text-text-primary cl-organizationPreviewMainIdentifier">
            {organization?.name || "Software Development"}
          </span>
        </div>
      </button>
    </div>
  );

  const workspaceSections = [
    {
      key: "workspace",
      title: "Workspace",
      headerSlot: workspaceSwitcherSlot,
      items: [
        {
          key: "/projects",
          label: "Projects",
          icon: RiFolderLine,
          href: "/projects",
          onMouseDown: (e) => handleFastNav("/projects", e),
        },
        ...(canViewAnalytics
          ? [
              {
                key: "/analytics",
                label: "Analytics",
                icon: RiLineChartLine,
                href: "/analytics",
                onMouseDown: (e) => handleFastNav("/analytics", e),
              },
            ]
          : []),
        ...(canViewTeam
          ? [
              {
                key: "/team",
                label: "Team",
                icon: RiGroupLine,
                href: "/team",
                onMouseDown: (e) => handleFastNav("/team", e),
              },
            ]
          : []),
      ],
    },
  ];

  const formatCompactAge = (rawDate) => {
    if (!rawDate) return "now";
    const diffMs = Math.max(0, Date.now() - new Date(rawDate).getTime());
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return "now";
    if (mins < 60) return `${mins}m`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d`;
    return new Date(rawDate).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  };

  const openNewAgentChat = (e) => {
    if (e && e.button !== 0) return;
    if (e && (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) return;
    e?.preventDefault?.();
    setIsMobileNavOpen(false);
    setOptimisticPath("/agent");
    if (location.pathname === "/agent" && location.search === "?new=1") {
      window.dispatchEvent(new CustomEvent("kriri-agent-new-chat"));
      return;
    }
    navigate("/agent?new=1");
  };

  const agentRecentItems = (() => {
    const mapConvChild = (conv) => ({
      key: String(conv.id),
      label: conv.title || "Untitled conversation",
      href: `/agent?conversationId=${encodeURIComponent(conv.id)}`,
      badge: formatCompactAge(conv.updated_at || conv.created_at),
    });

    const pinnedConvs = agentConversations.filter((c) => pinnedChatIds.includes(c.id));
    const regularConvs = agentConversations.filter((c) => !pinnedChatIds.includes(c.id));

    if (agentConversations.length === 0) {
      return [
        {
          key: "agent-open-workspace",
          label: "Start a conversation",
          icon: RiChat3Line,
          href: "/agent?new=1",
          onClick: openNewAgentChat,
        },
      ];
    }

    const folders = [];
    if (pinnedConvs.length > 0) {
      folders.push({
        key: "agent-pinned",
        label: "Pinned",
        icon: RiPushpinLine,
        defaultOpen: true,
        children: pinnedConvs.slice(0, 8).map(mapConvChild),
      });
    }
    if (regularConvs.length > 0) {
      folders.push({
        key: "agent-recent-chats",
        label: "Recent chats",
        icon: RiFolderLine,
        openIcon: RiFolderOpenLine,
        defaultOpen:
          pinnedConvs.length === 0 ||
          regularConvs.some((c) => String(c.id) === String(activeAgentConvId)),
        children: regularConvs.slice(0, 20).map(mapConvChild),
      });
    }
    return folders;
  })();

  const sidebarTabs = [
    {
      key: "home",
      label: "Home",
      icon: RiHome7Fill,
      items: primarySidebarItems,
      sections: workspaceSections,
    },
    ...(canUseAIReadOnly
      ? [
          {
            key: "agent",
            label: "Agent",
            icon: RiChatSmile3Fill,
            header: "none",
            items: [
              {
                key: "agent-new",
                label: "New chat",
                icon: RiAddFill,
                href: "/agent?new=1",
                onClick: openNewAgentChat,
              },
              {
                key: "agent-customize",
                label: "Customize",
                icon: RiGuideLine,
                href: "/settings?tab=agent",
                onMouseDown: (e) => handleFastNav("/settings?tab=agent", e),
              },
            ],
            sections: [
              {
                key: "recents",
                title: "Recents",
                items: agentRecentItems,
              },
            ],
          },
        ]
      : []),
  ];

  const handleAgentThreadSelect = (key) => {
    setIsMobileNavOpen(false);
    setOptimisticPath("/agent");
    navigate(`/agent?conversationId=${encodeURIComponent(key)}`);
    return true;
  };

  const sidebarSearchSections = useMemo(() => {
    const q = sidebarSearchQuery.trim().toLowerCase();
    if (!q) return [];

    const rankMatches = (items, getFields) => {
      const scored = [];
      for (const item of items) {
        const fields = getFields(item)
          .filter(Boolean)
          .map((f) => String(f).toLowerCase());
        let best = Infinity;
        for (let i = 0; i < fields.length; i++) {
          const idx = fields[i].indexOf(q);
          if (idx === -1) continue;
          const tier = (i === 0 ? 0 : 10) + (fields[i] === q ? 0 : idx === 0 ? 1 : 2);
          if (tier < best) best = tier;
        }
        if (best < Infinity) scored.push({ item, score: best });
      }
      scored.sort((a, b) => a.score - b.score);
      return scored.slice(0, 8).map((s) => s.item);
    };

    const allMatchedProjects = rankMatches(storeProjects, (p) => [
      p.name,
      p.identifier,
      p.slug,
      p.status,
      p.health,
    ]);

    const allMatchedIssues = rankMatches(storeTasks, (t) => [
      t.title,
      t.project_identifier ? `${t.project_identifier}-${t.id}` : `TASK-${t.id}`,
      `#${t.id}`,
      t.project_name,
      t.status,
      t.priority,
    ]);

    const bothMatched = allMatchedProjects.length > 0 && allMatchedIssues.length > 0;
    const matchedProjects = bothMatched ? allMatchedProjects.slice(0, 5) : allMatchedProjects;
    const matchedIssues = bothMatched ? allMatchedIssues.slice(0, 5) : allMatchedIssues;

    const resultSections = [];
    if (matchedProjects.length > 0) {
      resultSections.push({
        key: "search-projects",
        title: "Projects",
        items: matchedProjects.map((p) => {
          const path = `/projects/${p.id}`;
          return {
            key: `search-project-${p.id}`,
            label: p.name || "Untitled project",
            icon: RiFolderLine,
            href: path,
            badge: p.identifier || p.status,
            keywords: [p.identifier, p.slug, p.status, p.health].filter(Boolean).join(" "),
            onMouseDown: (e) => handleFastNav(path, e),
          };
        }),
      });
    }

    if (matchedIssues.length > 0) {
      resultSections.push({
        key: "search-issues",
        title: "Issues",
        items: matchedIssues.map((t) => {
          const path = `/tasks/${t.id}`;
          const issueKey = t.project_identifier
            ? `${t.project_identifier}-${t.id}`
            : `#${t.id}`;
          return {
            key: `search-issue-${t.id}`,
            label: t.title || "Untitled issue",
            icon: RiCheckboxCircleLine,
            href: path,
            badge: issueKey,
            keywords: [issueKey, `#${t.id}`, `TASK-${t.id}`, t.project_name, t.status, t.priority]
              .filter(Boolean)
              .join(" "),
            onMouseDown: (e) => handleFastNav(path, e),
          };
        }),
      });
    }

    return resultSections;
  }, [sidebarSearchQuery, storeProjects, storeTasks, handleFastNav]);

  const renderSidebarHeaderAction = () =>
    canManageIssues ? (
      <ActionTooltip label="New issue" shortcut="C" side="bottom" sideOffset={6}>
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="p-1 text-foreground-icon-tertiary hover:text-foreground-icon-primary hover:bg-background-tertiary-hover/60 rounded-lg transition-colors cursor-pointer"
          aria-label="New issue"
        >
          <RiEditBoxLine className="size-4" />
        </button>
      </ActionTooltip>
    ) : null;

  const renderUserMenu = (collapsedForMenu) => (
    <DashboardUserMenu
      collapsed={collapsedForMenu}
      name={displayUserName}
      initials={initials}
      avatarUrl={avatarUrl}
      menuHeader={
        <div className="p-2.5 border-b border-border-button-default mb-1">
          <div className="flex items-center gap-2.5">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={userFullName}
                className="w-8 h-8 rounded-full object-cover ring-1 ring-border-button-default shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-background-tertiary-default border border-border-button-default flex items-center justify-center text-text-primary text-xs font-semibold shrink-0">
                {initials}
              </div>
            )}
            <div className="flex flex-col min-w-0">
              <div className="text-body-medium text-text-primary truncate">{userFullName}</div>
              {userUsername && (
                <div className="text-caption-1-regular text-text-secondary truncate font-mono">
                  @{userUsername}
                </div>
              )}
              {userEmail && (
                <div className="text-caption-2-regular text-text-tertiary truncate" title={userEmail}>
                  {userEmail}
                </div>
              )}
            </div>
          </div>
        </div>
      }
      menuContent={(closeMenu) => (
        <div className="flex flex-col gap-0.5 p-0.5">
          <AriaButton
            type="button"
            onPress={() => {
              closeMenu();
              openPreferencesModal("general");
            }}
            className="flex w-full cursor-pointer items-center justify-between rounded-2lg px-2 py-1.5 text-start text-body-medium text-text-primary outline-none transition-colors hover:bg-background-primary-hover focus-visible:bg-background-primary-hover"
          >
            <span className="flex items-center gap-2">
              <RiSettings4Line className="size-4 shrink-0 text-foreground-icon-secondary" />
              <span>Preferences…</span>
            </span>
            <span className="text-caption-2-medium text-text-tertiary font-mono">G then S</span>
          </AriaButton>
          {canViewWorkspaceSettings && (
            <AriaButton
              type="button"
              onPress={() => {
                navigate("/settings?tab=organization");
                closeMenu();
              }}
              className="flex w-full cursor-pointer items-center justify-between rounded-2lg px-2 py-1.5 text-start text-body-medium text-text-primary outline-none transition-colors hover:bg-background-primary-hover focus-visible:bg-background-primary-hover"
            >
              <span className="flex items-center gap-2">
                <RiBuildingLine className="size-4 shrink-0 text-foreground-icon-secondary" />
                <span>Workspace settings</span>
              </span>
              <span className="text-caption-2-medium text-text-tertiary font-mono">G then K</span>
            </AriaButton>
          )}
          {canViewTeam && (
            <AriaButton
              type="button"
              onPress={() => {
                navigate("/team");
                closeMenu();
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-2lg px-2 py-1.5 text-start text-body-medium text-text-primary outline-none transition-colors hover:bg-background-primary-hover focus-visible:bg-background-primary-hover"
            >
              <RiGroupLine className="size-4 shrink-0 text-foreground-icon-secondary" />
              <span>Invite and manage members</span>
            </AriaButton>
          )}
          <AriaButton
            type="button"
            onPress={(e) => {
              toggleTheme("eclipse", e.target);
              closeMenu();
            }}
            className="flex w-full cursor-pointer items-center justify-between rounded-2lg px-2 py-1.5 text-start text-body-medium text-text-primary outline-none transition-colors hover:bg-background-primary-hover focus-visible:bg-background-primary-hover"
          >
            <span className="flex items-center gap-2">
              {effectiveTheme === "dark" ? (
                <RiSunLine className="size-4 shrink-0 text-foreground-icon-secondary" />
              ) : (
                <RiMoonLine className="size-4 shrink-0 text-foreground-icon-secondary" />
              )}
              <span>{profileThemeLabel}</span>
            </span>
          </AriaButton>
          <div className="-mx-1 my-1 h-px bg-border-button-default" />
          <AriaButton
            type="button"
            onPress={() => {
              closeMenu();
              handleSignOut();
            }}
            className="flex w-full cursor-pointer items-center justify-between rounded-2lg px-2 py-1.5 text-start text-body-medium text-text-primary outline-none transition-colors hover:bg-background-primary-hover focus-visible:bg-background-primary-hover"
          >
            <span className="flex items-center gap-2">
              <RiLogoutBoxRLine className="size-4 shrink-0 text-foreground-icon-secondary" />
              <span>Log out</span>
            </span>
            <span className="text-caption-2-medium text-text-tertiary font-mono">⌥⇧Q</span>
          </AriaButton>
        </div>
      )}
    />
  );

  const renderSidebarFooter = (isMobileDrawer = false) => {
    const collapsedForFooter = !isMobileDrawer && isSidebarCollapsed;
    const activeThemeMode = effectiveTheme === "dark" ? "dark" : "light";

    return (
      <div
        className={cx(
          "flex w-full",
          collapsedForFooter
            ? "flex-col items-center"
            : "items-center justify-between gap-2 px-0.5",
        )}
      >
        <DashboardHelpMenu
          collapsed={collapsedForFooter}
          themeValue={activeThemeMode}
          onThemeChange={(mode, el) => {
            if (mode !== activeThemeMode) toggleTheme("eclipse", el);
          }}
          onOpenContact={() => {
            if (isMobileDrawer) setIsMobileNavOpen(false);
            setIsContactOpen(true);
          }}
          onOpenShortcuts={() => {
            if (isMobileDrawer) setIsMobileNavOpen(false);
            setIsHelpOpen(true);
          }}
          onOpenSettings={() => {
            if (isMobileDrawer) setIsMobileNavOpen(false);
            openPreferencesModal("general");
          }}
          onOpenChangelog={(releaseId) => {
            if (isMobileDrawer) setIsMobileNavOpen(false);
            setSelectedRelease(releaseId);
            setIsChangelogOpen(true);
          }}
        />

        {organization && isReadOnly && !collapsedForFooter && (
          <span
            data-testid="sidebar-role-badge"
            title={
              isGuest
                ? "Guest: Scoped read-only access to assigned or shared items only"
                : "Viewer: Workspace-wide read-only access"
            }
            className={cx(
              "px-2 py-0.5 rounded-full text-[11px] font-medium border truncate max-w-[124px]",
              isGuest
                ? "bg-amber-500/12 border-amber-500/25 text-amber-600 dark:text-amber-300"
                : "bg-sky-500/12 border-sky-500/25 text-sky-600 dark:text-sky-300",
            )}
          >
            {workspaceRole} {isViewer ? "· Read-only" : "· Scoped"}
          </span>
        )}
      </div>
    );
  };

  return (
    <div
      className={`flex w-full bg-[var(--background,#fbfbfb)] dark:bg-[var(--background,#000000)] text-text-primary text-[13px] font-sans selection:bg-accent/30 selection:text-white transition-colors duration-200 ${
        isFullViewportRoute
          ? "h-[100dvh] overflow-hidden"
          : "min-h-screen md:h-[100dvh] md:overflow-hidden"
      }`}
      style={{ backgroundColor: "var(--background)" }}
    >
      {/* BoardUI Floating Desktop Sidebar */}
      <div className="hidden md:flex shrink-0 p-2 pe-0">
        <DashboardSidebar
          collapsed={isSidebarCollapsed}
          onCollapsedChange={(next) => {
            if (next !== isSidebarCollapsed) toggleSidebar();
          }}
          tabs={sidebarTabs.length > 1 ? sidebarTabs : undefined}
          items={sidebarTabs.length > 1 ? undefined : primarySidebarItems}
          sections={sidebarTabs.length > 1 ? undefined : workspaceSections}
          selected={selectedNavKey}
          onSubItemSelect={handleAgentThreadSelect}
          quickSearchLabel="Search"
          quickSearchShortcut="⌘L"
          searchSections={sidebarSearchSections}
          onSearchQueryChange={setSidebarSearchQuery}
          onSearchOpen={handleSidebarSearchOpen}
          headerAction={renderSidebarHeaderAction()}
          userMenu={renderUserMenu(isSidebarCollapsed)}
          footer={renderSidebarFooter(false)}
        />
      </div>

      {/* Main Content Area (sits directly on the canvas so only the sidebar is elevated) */}
      <main
        className={`flex-1 flex flex-col min-w-0 relative z-0 bg-transparent ${
          isFullViewportRoute
            ? "h-full overflow-hidden"
            : "min-h-screen md:h-full md:overflow-hidden"
        }`}
      >
        <div
          className={`flex-1 min-h-0 bg-transparent ${
            location.pathname.startsWith("/inbox") || location.pathname.startsWith("/agent")
              ? "h-full overflow-hidden overscroll-y-contain"
              : location.pathname.startsWith("/kanban") || location.pathname === "/tasks" || location.pathname === "/tasks/" || location.pathname === "/projects" || location.pathname === "/projects/"
                ? "h-full overflow-hidden flex flex-col px-3.5 pt-2 pb-0 sm:px-4 sm:pt-3 sm:pb-0 md:px-6 lg:px-8 md:pt-4 md:pb-0 overscroll-y-contain"
                : location.pathname.startsWith("/projects/") || location.pathname.startsWith("/tasks/")
                  ? "h-full overflow-hidden flex flex-col"
                  : "w-full md:h-full md:overflow-y-auto md:overflow-x-hidden px-3.5 pt-2 pb-8 sm:px-4 sm:pt-4 sm:pb-8 md:px-6 lg:px-8 md:py-6"
          }`}
        >
          <Suspense fallback={<ContextualRouteSkeleton pathname={location.pathname} />}>
            <Outlet context={outletContext} />
          </Suspense>
        </div>
      </main>

      {canUseAIReadOnly && isAIAssistantOpen && (
        <Suspense fallback={null}>
          <AIAssistantModal
            isOpen={isAIAssistantOpen}
            onClose={() => {
              setIsAIAssistantOpen(false);
              setSelectedConversationId(null);
            }}
            selectedConversationId={selectedConversationId}
          />
        </Suspense>
      )}

      {/* Mobile Drawer using BoardUI DashboardSidebar */}
      {isMobileNavOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[100] h-[100dvh] md:hidden">
            <div
              className="fixed inset-0 h-[100dvh] touch-none overscroll-none bg-black/25 dark:bg-black/55 transition-opacity"
              onClick={() => setIsMobileNavOpen(false)}
            />
            <div
              className="fixed inset-y-0 left-0 z-10 flex h-[100dvh] w-[280px] max-w-[85vw] flex-col bg-background-full border-r border-border-button-default shadow-2xl box-border"
              style={{
                backgroundColor: "var(--color-background-full)",
                paddingTop: "env(safe-area-inset-top, 0px)",
                paddingBottom: "env(safe-area-inset-bottom, 0px)",
              }}
            >
              <DashboardSidebar
                mobile
                flat
                fluid
                onClose={() => setIsMobileNavOpen(false)}
                tabs={sidebarTabs.length > 1 ? sidebarTabs : undefined}
                items={sidebarTabs.length > 1 ? undefined : primarySidebarItems}
                sections={sidebarTabs.length > 1 ? undefined : workspaceSections}
                selected={selectedNavKey}
                onSubItemSelect={handleAgentThreadSelect}
                quickSearchLabel="Search"
                quickSearchShortcut="⌘L"
                searchSections={sidebarSearchSections}
                onSearchQueryChange={setSidebarSearchQuery}
                onSearchOpen={handleSidebarSearchOpen}
                userMenu={renderUserMenu(false)}
                footer={renderSidebarFooter(true)}
                className="h-full"
              />
            </div>
          </div>,
          document.body,
        )}

      <WorkspaceGlobalShortcuts
        isCreateTaskOpen={isModalOpen}
        onCreateTaskOpenChange={setIsModalOpen}
        isHelpOpen={isHelpOpen}
        onHelpOpenChange={setIsHelpOpen}
        onToggleSidebar={toggleSidebar}
        onToggleAgent={handleToggleAgentModal}
        dataScopeKey={dataScopeKey}
      />

      {isContactOpen && (
        <Suspense fallback={null}>
          <ContactModal
            isOpen={isContactOpen}
            onOpenChange={setIsContactOpen}
          />
        </Suspense>
      )}

      {isChangelogOpen && (
        <Suspense fallback={null}>
          <ChangelogModal
            isOpen={isChangelogOpen}
            onOpenChange={setIsChangelogOpen}
            initialRelease={selectedRelease}
          />
        </Suspense>
      )}
    </div>
  );
}
