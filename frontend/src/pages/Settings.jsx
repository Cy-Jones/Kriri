import { useState, useEffect, useMemo, useCallback, useRef, lazy, Suspense } from "react";
import { createPortal } from "react-dom";
import { useOrganization, useUser, useClerk, useReverification, UserProfile, OrganizationProfile } from "@clerk/react";
import { isReverificationCancelledError } from "@clerk/react/errors";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import {
  Building,
  Check,
  Users,
  SlidersHorizontal,
  ChevronDown,
  ChevronRight,
  RotateCcw,
  Wand2,
  AlertCircle,
  Plus,
} from "lucide-react";
import {
  RiAlertLine,
  RiArrowLeftLine,
  RiArrowLeftSLine,
  RiBuildingLine,
  RiEqualizer3Line,
  RiLineChartLine,
  RiMenuLine,
  RiSideBarLine,
  RiUser3Line,
} from "@remixicon/react";
import { Button as AriaButton } from "react-aria-components";
import { DashboardSidebar } from "../components/application/dashboard/dashboard-sidebar";
import { Tooltip, TooltipTrigger } from "../components/base/tooltip/tooltip";
import { openPreferencesModal } from "../lib/userPreferences";
import { useWorkspaceRole } from "../hooks/useWorkspaceRole";
import RoleAccessNotice from "../components/RoleAccessNotice";
import { SettingsSkeleton } from "../components/skeletons/PageSkeletons";
import ConfirmModal from "../components/ConfirmModal";
import WorkspaceGlobalShortcuts from "../components/WorkspaceGlobalShortcuts";
import { isBlockingOverlayOpen } from "../hooks/useGlobalShortcuts";
import AISettingsView from "../components/ai/AISettingsView";
const AIAssistantModal = lazy(() => import("../components/ai/AIAssistantModal"));
import { KririAgentIcon } from "../components/ai/KririAgentIcon";
import { copyTextToClipboard } from "@/lib/use-copy-feedback";
import { api, setActiveWorkspaceId, clearUserSessionData } from "@/lib/api";
import { clearActiveThemeStorage } from "../lib/userTheme";
import { sileo } from "sileo";
import { playUiSound } from "@/lib/sound";
import { Button } from "@/components/base/buttons/button";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/base/modal/modal";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import WorkspaceGeneralSettings from "../components/settings/WorkspaceGeneralSettings";
import {
  ClerkCard,
  ClerkSection,
  ClerkRow,
  ClerkSelect,
  ClerkSwitch,
} from "../components/settings/ClerkFormControls";

const formatKririSlug = (raw) => {
  let text = (raw || "workspace")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
  if (!text) text = "workspace";
  if (text.startsWith("kriri-")) text = text.slice(6);
  const match = text.match(/^(.*?)-(\d+)$/);
  if (match) {
    const base = match[1] || "workspace";
    const num = String(parseInt(match[2], 10) || 1).padStart(2, "0");
    return `kriri-${base}-${num}`;
  }
  return `kriri-${text}-01`;
};

export default function Settings() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const {
    role: authoritativeRole,
    isGuest,
    isReadOnly,
    canManageWorkspaceSettings,
  } = useWorkspaceRole();

  const handleBack = useCallback(() => {
    const lastWorkspacePath = sessionStorage.getItem("kriri-last-workspace-path");
    if (lastWorkspacePath && !lastWorkspacePath.startsWith("/settings")) {
      navigate(lastWorkspacePath);
    } else {
      navigate("/dashboard");
    }
  }, [navigate]);

  const initialTab = useMemo(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam) {
      const lower = tabParam.toLowerCase();
      if (lower === "ai") return "agent";
      if (lower === "connected-accounts" || lower === "connected" || lower === "accounts" || lower === "security" || lower === "profile") return "profile";
      if (lower === "general" || lower === "members" || lower === "organization") return "organization";
      if (lower === "preferences" || lower === "appearance" || lower === "notifications" || lower === "shortcuts") {
        return isGuest ? "profile" : "organization";
      }
      return tabParam;
    }
    const path = location.pathname.toLowerCase();
    if (path.includes("profile") || path.includes("connected-accounts") || path.includes("connected") || path.includes("security")) return "profile";
    if (path.includes("organization") || path.includes("general") || path.includes("members")) return "organization";
    if (path.includes("agent")) return "agent";
    if (path.includes("usage")) return "usage";
    if (path.includes("ai")) return "agent";
    if (path.includes("danger")) return "danger";
    return isGuest ? "profile" : "organization";
  }, [searchParams, location.pathname, isGuest]);

  const [activeTab, setActiveTab] = useState(initialTab);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isOrgNavOpen, setIsOrgNavOpen] = useState(false);
  const [isProfileNavOpen, setIsProfileNavOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.innerWidth >= 768 && window.innerWidth < 1024;
  });

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (
        isBlockingOverlayOpen() ||
        document.querySelector('[data-kriri-panel="true"]')
      ) {
        return;
      }
      if (
        e.target instanceof Element &&
        e.target.closest(
          'input, textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"]',
        )
      ) {
        return;
      }
      if (isMobileSidebarOpen) {
        setIsMobileSidebarOpen(false);
        return;
      }
      handleBack();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleBack, isMobileSidebarOpen]);
  const [isAIAssistantOpen, setIsAIAssistantOpen] = useState(false);
  const [selectedConversationId, setSelectedConversationId] = useState(null);

  useEffect(() => {
    const handleOpenAI = () => setIsAIAssistantOpen(true);
    window.addEventListener("open-ai-assistant", handleOpenAI);
    return () => {
      window.removeEventListener("open-ai-assistant", handleOpenAI);
    };
  }, []);

  const { organization, membership, isLoaded: isOrgLoaded } = useOrganization();
  const { user, isLoaded: isUserLoaded } = useUser();
  const { openUserProfile, openCreateOrganization, signOut, setActive } = useClerk();

  // Clerk Sensitive Action Reverification Handlers
  const createExternalAccountWithReverification = useReverification((params) =>
    user?.createExternalAccount(params)
  );
  const createEmailAddressWithReverification = useReverification((params) =>
    user?.createEmailAddress(params)
  );
  const destroyExternalAccountWithReverification = useReverification((account) =>
    account?.destroy()
  );
  const destroyEmailAddressWithReverification = useReverification((emailObj) =>
    emailObj?.destroy()
  );
  const destroyOrganizationWithReverification = useReverification((org) =>
    org?.destroy()
  );

  const primaryEmail = useMemo(() => {
    return (
      user?.primaryEmailAddress?.emailAddress ||
      user?.emailAddresses?.[0]?.emailAddress ||
      localStorage.getItem("kriri-user-email") ||
      ""
    );
  }, [user]);

  // Workspace form state
  const [workspaceName, setWorkspaceName] = useState("");
  const [isSavingOrg, setIsSavingOrg] = useState(false);
  const [orgSuccess, setOrgSuccess] = useState(false);
  const [orgError, setOrgError] = useState(null);

  // Profile form state
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [jobTitle, setJobTitle] = useState(() => {
    const saved = localStorage.getItem("kriri-user-title");
    if (!saved || saved === "Software engineer") return "";
    return saved;
  });
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [username, setUsername] = useState(() => {
    return localStorage.getItem("kriri-user-username") || "";
  });
  const [usernameStatus, setUsernameStatus] = useState({
    status: "idle", // 'idle' | 'checking' | 'available' | 'taken' | 'error'
    message: "",
    suggestions: [],
  });
  const checkUsernameTimeoutRef = useRef(null);
  const initialUsernameRef = useRef("");

  // Connected accounts modal states
  const [isAddEmailModalOpen, setIsAddEmailModalOpen] = useState(false);
  const [newEmailInput, setNewEmailInput] = useState("");
  const [emailVerificationStep, setEmailVerificationStep] = useState("input"); // 'input' | 'verify'
  const [verificationCode, setVerificationCode] = useState("");
  const [isProcessingEmail, setIsProcessingEmail] = useState(false);
  const [pendingEmailObj, setPendingEmailObj] = useState(null);

  const [isDisconnectModalOpen, setIsDisconnectModalOpen] = useState(false);
  const [accountToDisconnect, setAccountToDisconnect] = useState(null);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [isLeaveWorkspaceModalOpen, setIsLeaveWorkspaceModalOpen] = useState(false);
  const [isLeavingWorkspace, setIsLeavingWorkspace] = useState(false);
  const avatarInputRef = useRef(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [profileError, setProfileError] = useState(null);

  // Agent Personalization State
  const [agentTone, setAgentTone] = useState(() => {
    return localStorage.getItem("kriri-agent-tone") || "concise";
  });
  const [agentInstructions, setAgentInstructions] = useState(() => {
    return (
      localStorage.getItem("kriri-agent-instructions") ||
      "Focus on clean code, idiomatic React and Tailwind CSS patterns, and concise explanations."
    );
  });
  const [agentReasoningDepth, setAgentReasoningDepth] = useState(() => {
    return localStorage.getItem("kriri-agent-reasoning-depth") || "balanced";
  });
  const [agentAutoSubtasks, setAgentAutoSubtasks] = useState(() => {
    return localStorage.getItem("kriri-agent-auto-subtasks") !== "false";
  });
  const [agentArchBlueprints, setAgentArchBlueprints] = useState(() => {
    return localStorage.getItem("kriri-agent-arch-blueprints") !== "false";
  });
  const [agentClarifyingDecisions, setAgentClarifyingDecisions] = useState(() => {
    return localStorage.getItem("kriri-agent-clarifying-decisions") !== "false";
  });
  const [agentProactiveRisk, setAgentProactiveRisk] = useState(() => {
    return localStorage.getItem("kriri-agent-proactive-risk") !== "false";
  });
  const [agentMemory, setAgentMemory] = useState(() => {
    return localStorage.getItem("kriri-agent-memory") !== "false";
  });
  const [isSavingAgent, setIsSavingAgent] = useState(false);
  const [agentSavedSuccess, setAgentSavedSuccess] = useState(false);

  const handleSaveAgent = () => {
    setIsSavingAgent(true);
    localStorage.setItem("kriri-agent-tone", agentTone);
    localStorage.setItem("kriri-agent-instructions", agentInstructions);
    localStorage.setItem("kriri-agent-reasoning-depth", agentReasoningDepth);
    localStorage.setItem("kriri-agent-auto-subtasks", String(agentAutoSubtasks));
    localStorage.setItem("kriri-agent-arch-blueprints", String(agentArchBlueprints));
    localStorage.setItem("kriri-agent-clarifying-decisions", String(agentClarifyingDecisions));
    localStorage.setItem("kriri-agent-proactive-risk", String(agentProactiveRisk));
    localStorage.setItem("kriri-agent-memory", String(agentMemory));

    setTimeout(() => {
      setIsSavingAgent(false);
      setAgentSavedSuccess(true);
      playUiSound("success");
      sileo.success({
        title: "Agent personalization saved",
        description: "Your workspace AI instructions and persona are now active.",
      });
      setTimeout(() => setAgentSavedSuccess(false), 3000);
    }, 250);
  };

  const handleResetAgent = () => {
    setAgentTone("concise");
    setAgentInstructions(
      "Focus on clean code, idiomatic React and Tailwind CSS patterns, and concise explanations."
    );
    setAgentReasoningDepth("balanced");
    setAgentAutoSubtasks(true);
    setAgentArchBlueprints(true);
    setAgentClarifyingDecisions(true);
    setAgentProactiveRisk(true);
    setAgentMemory(true);
    playUiSound("toggle");
    sileo.info({
      title: "Agent settings reset",
      description: "Default workspace instructions restored.",
    });
  };

  const [copiedId, setCopiedId] = useState(false);
  const [currentWorkspace, setCurrentWorkspace] = useState(null);

  // Sync tab with URL
  const handleSelectTab = useCallback(
    (tabId) => {
      setActiveTab(tabId);
      setSearchParams({ tab: tabId }, { replace: true });
      setIsMobileSidebarOpen(false);
    },
    [setSearchParams],
  );

  useEffect(() => {
    const tabFromUrl = searchParams.get("tab");
    const path = location.pathname.toLowerCase();
    const rawKey = tabFromUrl
      ? tabFromUrl.toLowerCase()
      : path.includes("preferences")
        ? "preferences"
        : path.includes("notifications")
          ? "notifications"
          : null;

    if (rawKey === "preferences" || rawKey === "appearance" || rawKey === "notifications" || rawKey === "shortcuts") {
      const targetModalPage = rawKey === "preferences" ? "general" : rawKey;
      const fallbackTab = isGuest ? "profile" : "organization";
      setActiveTab(fallbackTab);
      setSearchParams({ tab: fallbackTab }, { replace: true });
      openPreferencesModal(targetModalPage);
      return;
    }

    if (tabFromUrl) {
      const lower = tabFromUrl.toLowerCase();
      if (lower === "connected-accounts" || lower === "connected" || lower === "accounts" || lower === "security") {
        setActiveTab("profile");
        setSearchParams({ tab: "profile" }, { replace: true });
        return;
      }
      if (lower === "general" || lower === "members") {
        setActiveTab("organization");
        setSearchParams({ tab: "organization" }, { replace: true });
        return;
      }
      if (tabFromUrl === "ai") {
        setActiveTab("agent");
        setSearchParams({ tab: "agent" }, { replace: true });
        return;
      }
      if (tabFromUrl !== activeTab) {
        setActiveTab(tabFromUrl);
      }
    }
  }, [searchParams, activeTab, setSearchParams, location.pathname, isGuest]);

  useEffect(() => {
    let active = true;
    api
      .get("/workspaces/current")
      .then((data) => {
        if (active && data) {
          setCurrentWorkspace(data);
          if (data.id) {
            setActiveWorkspaceId(data.id);
          }
        }
      })
      .catch((err) => {
        console.warn("Could not load current workspace:", err.message);
      });
    return () => {
      active = false;
    };
  }, [organization?.id]);

  useEffect(() => {
    if (organization?.name) {
      setWorkspaceName(organization.name);
    } else if (isOrgLoaded && !organization) {
      setWorkspaceName("Personal Workspace");
    }
  }, [organization, isOrgLoaded]);

  useEffect(() => {
    if (user) {
      const fName = user.firstName || "";
      const lName = user.lastName || "";
      setFirstName(fName);
      setLastName(lName);
      const computedFull = user.fullName || `${fName} ${lName}`.trim() || localStorage.getItem("kriri-user-fullname") || "Cyrus Jones";
      setFullName(computedFull);
      const userMail = user.primaryEmailAddress?.emailAddress || user.emailAddresses?.[0]?.emailAddress || localStorage.getItem("kriri-user-email") || "";
      setEmail(userMail);
      if (user.username) {
        setUsername(user.username);
        initialUsernameRef.current = user.username;
      } else {
        api.get("/auth/me").then((me) => {
          if (me?.username) {
            setUsername(me.username);
            initialUsernameRef.current = me.username;
            localStorage.setItem("kriri-user-username", me.username);
          } else {
            const fallbackUsername = user.emailAddresses?.[0]?.emailAddress?.split("@")[0] || "cyruskjones";
            const saved = localStorage.getItem("kriri-user-username") || fallbackUsername;
            setUsername(saved);
            initialUsernameRef.current = saved;
          }
        }).catch(() => {
          const fallbackUsername = user.emailAddresses?.[0]?.emailAddress?.split("@")[0] || "cyruskjones";
          const saved = localStorage.getItem("kriri-user-username") || fallbackUsername;
          setUsername(saved);
          initialUsernameRef.current = saved;
        });
      }
      if (user.unsafeMetadata?.title) {
        setJobTitle(user.unsafeMetadata.title);
      }
    }
  }, [user]);

  // Workspace save handler
  const handleSaveWorkspace = async () => {
    if (!organization) {
      setOrgError("Cannot rename personal workspace");
      return;
    }
    setIsSavingOrg(true);
    setOrgError(null);
    setOrgSuccess(false);
    try {
      await organization.update({ name: workspaceName });
      setOrgSuccess(true);
      playUiSound("success");
      sileo.success({ title: "Workspace updated", description: workspaceName });
      setTimeout(() => setOrgSuccess(false), 3000);
    } catch (err) {
      setOrgError(err.message || "Failed to update workspace name");
    } finally {
      setIsSavingOrg(false);
    }
  };

  // Deletion modals state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeletingWorkspace, setIsDeletingWorkspace] = useState(false);

  const isOrgWorkspace = Boolean(organization);
  const isOwnerOrAdmin =
    isOrgWorkspace &&
    (membership?.role === "org:admin" ||
      currentWorkspace?.role === "Owner" ||
      currentWorkspace?.role === "Admin" ||
      organization?.creatorId === user?.id);

  const handleDeleteWorkspaceClick = () => {
    if (!isOrgWorkspace) {
      sileo.info({
        title: "Personal Workspace",
        description:
          "Personal workspaces cannot be deleted as they are bound to your user account.",
      });
      return;
    }
    if (!isOwnerOrAdmin) {
      sileo.warning({
        title: "Action restricted",
        description:
          "Only the workspace owner or administrator can delete this workspace.",
      });
      return;
    }
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDeleteWorkspace = async () => {
    setIsDeletingWorkspace(true);
    const workspaceTitle = workspaceName || organization?.name || "Workspace";
    try {
      if (organization?.destroy) {
        await destroyOrganizationWithReverification(organization);
      }
      await api.delete("/workspaces/current");
      setActiveWorkspaceId(null);
      if (setActive) {
        try {
          await setActive({ organization: null });
        } catch (setActiveErr) {
          console.warn("Clerk setActive to personal error:", setActiveErr);
        }
      }
      setIsDeleteModalOpen(false);
      sileo.success({
        title: "Workspace deleted",
        description: `"${workspaceTitle}" has been permanently removed.`,
      });
      navigate("/dashboard");
      window.location.reload();
    } catch (err) {
      if (isReverificationCancelledError(err) || err?.code === "reverification_cancelled") {
        return;
      }
      console.error("Failed to delete workspace:", err);
      sileo.error({
        title: "Deletion failed",
        description: err.message || "Failed to delete workspace.",
      });
    } finally {
      setIsDeletingWorkspace(false);
    }
  };

  const [isDeleteAccountModalOpen, setIsDeleteAccountModalOpen] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  const userEmail =
    user?.primaryEmailAddress?.emailAddress ||
    user?.emailAddresses?.[0]?.emailAddress ||
    "";

  const handleConfirmDeleteAccount = async () => {
    setIsDeletingAccount(true);
    try {
      await api.delete("/auth/account");
      if (user?.delete) {
        try {
          await user.delete();
        } catch (clerkErr) {
          console.warn("Clerk user.delete note:", clerkErr);
        }
      }
      setActiveWorkspaceId(null);
      setIsDeleteAccountModalOpen(false);
      sileo.success({
        title: "Account deleted",
        description: "Your account and data have been removed.",
      });
      clearUserSessionData();
      clearActiveThemeStorage();
      signOut(() => navigate("/"));
    } catch (err) {
      console.error("Failed to delete account:", err);
      sileo.error({
        title: "Account deletion failed",
        description: err.message || "Failed to delete account.",
      });
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e?.preventDefault();
    if (!user) return;
    setIsSavingProfile(true);
    setProfileError(null);
    setProfileSuccess(false);
    try {
      await user.update({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      });
      setProfileSuccess(true);
      setIsEditingProfile(false);
      playUiSound("success");
      sileo.success({ title: "Profile updated successfully" });
      setTimeout(() => setProfileSuccess(false), 3000);
    } catch (err) {
      setProfileError(err.message || "Failed to update profile");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleFullNameChange = (e) => {
    setFullName(e.target.value);
  };

  const handleSaveFullName = async () => {
    const trimmed = fullName.trim();
    if (!trimmed) return;
    localStorage.setItem("kriri-user-fullname", trimmed);
    const parts = trimmed.split(/\s+/);
    const newFirst = parts[0] || "";
    const newLast = parts.slice(1).join(" ") || "";
    setFirstName(newFirst);
    setLastName(newLast);
    playUiSound("toggle");
    if (user) {
      try {
        await user.update({ firstName: newFirst, lastName: newLast });
        sileo.success({ title: "Name saved" });
      } catch (err) {
        console.error("Failed to update name:", err);
      }
    }
  };

  const handleJobTitleChange = (e) => {
    setJobTitle(e.target.value);
  };

  const handleSaveJobTitle = async () => {
    localStorage.setItem("kriri-user-title", jobTitle);
    playUiSound("toggle");
    sileo.success({ title: "Title saved" });
    if (user) {
      try {
        await user.update({
          unsafeMetadata: {
            ...(user.unsafeMetadata || {}),
            title: jobTitle,
          },
        });
      } catch (err) {
        console.error("Failed to update title:", err);
      }
    }
  };

  const handleUsernameChange = (e) => {
    const raw = e.target.value;
    setUsername(raw);
    const clean = raw.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, "");

    if (checkUsernameTimeoutRef.current) {
      clearTimeout(checkUsernameTimeoutRef.current);
    }

    if (!clean) {
      setUsernameStatus({ status: "idle", message: "", suggestions: [] });
      return;
    }

    if (clean === initialUsernameRef.current) {
      setUsernameStatus({
        status: "available",
        message: "This is your current username.",
        suggestions: [],
      });
      return;
    }

    if (clean.length < 4) {
      setUsernameStatus({
        status: "error",
        message: "Username must be at least 4 characters",
        suggestions: [],
      });
      return;
    }

    if (clean.length > 64) {
      setUsernameStatus({
        status: "error",
        message: "Username cannot exceed 64 characters",
        suggestions: [],
      });
      return;
    }

    if (/^\d+$/.test(clean)) {
      setUsernameStatus({
        status: "error",
        message: "Username cannot consist only of numbers",
        suggestions: [],
      });
      return;
    }

    setUsernameStatus((prev) => ({ ...prev, status: "checking" }));

    checkUsernameTimeoutRef.current = setTimeout(async () => {
      try {
        const res = await api.get(`/auth/check-username?username=${encodeURIComponent(clean)}`);
        if (res.available) {
          setUsernameStatus({
            status: "available",
            message: res.message || `@${clean} is available!`,
            suggestions: [],
          });
        } else {
          setUsernameStatus({
            status: "taken",
            message: res.message || `@${clean} is already taken.`,
            suggestions: res.suggestions || [],
          });
        }
      } catch (err) {
        setUsernameStatus({
          status: "taken",
          message: err.message || `@${clean} is unavailable.`,
          suggestions: err.suggestions || [
            `${clean}${Math.floor(10 + Math.random() * 90)}`,
            `${clean}_01`,
            `${clean}7`,
          ],
        });
      }
    }, 350);
  };

  const handleApplySuggestion = (sug) => {
    setUsername(sug);
    setUsernameStatus({
      status: "available",
      message: `@${sug} is available!`,
      suggestions: [],
    });
    handleSaveUsernameDirect(sug);
  };

  const handleSaveUsernameDirect = async (nameToSave) => {
    const cleanUsername = (nameToSave || username).trim().toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 64);
    if (!cleanUsername || cleanUsername.length < 5 || /^\d+$/.test(cleanUsername)) return;

    try {
      const res = await api.patch("/auth/username", { username: cleanUsername });
      localStorage.setItem("kriri-user-username", cleanUsername);
      initialUsernameRef.current = cleanUsername;
      setUsername(cleanUsername);
      setUsernameStatus({
        status: "available",
        message: "Username saved successfully!",
        suggestions: [],
      });
      playUiSound("toggle");
      sileo.success({ title: "Username saved" });
      if (user) {
        try {
          await user.update({ username: cleanUsername });
        } catch (err) {
          console.warn("Clerk username update:", err.message);
        }
      }
    } catch (err) {
      const suggestions = err.suggestions || [];
      setUsernameStatus({
        status: "taken",
        message: err.message || `@${cleanUsername} is already taken.`,
        suggestions,
      });
      sileo.error({
        title: "Username already taken",
        description: err.message || "Please select an alternative username.",
      });
    }
  };

  const handleSaveUsername = () => {
    handleSaveUsernameDirect(username);
  };

  // Connected Accounts & Email Management Handlers
  const handleAddEmail = async (e) => {
    e?.preventDefault();
    const trimmed = newEmailInput.trim();
    if (!trimmed || !user) return;
    setIsProcessingEmail(true);
    try {
      const res = await createEmailAddressWithReverification({ email: trimmed });
      if (res && typeof res.prepareVerification === "function") {
        await res.prepareVerification({ strategy: "email_code" });
      }
      setPendingEmailObj(res);
      setEmailVerificationStep("verify");
      sileo.success({
        title: "Verification code sent",
        description: `Check your inbox at ${trimmed}`,
      });
    } catch (err) {
      if (isReverificationCancelledError(err) || err?.code === "reverification_cancelled") {
        return;
      }
      console.error("Create email error:", err);
      const isReverify =
        err.errors?.[0]?.code === "reverification_required" ||
        err.errors?.[0]?.code === "session_reverification_required" ||
        err.errors?.[0]?.message?.toLowerCase().includes("reverification") ||
        err.message?.toLowerCase().includes("reverification");
      if (isReverify && typeof openUserProfile === "function") {
        setIsAddEmailModalOpen(false);
        sileo.info({
          title: "Reverification required",
          description: "Please confirm your identity in the account manager.",
        });
        openUserProfile();
        return;
      }
      sileo.error({
        title: "Failed to add email",
        description: err.errors?.[0]?.message || err.message,
      });
    } finally {
      setIsProcessingEmail(false);
    }
  };

  const handleVerifyEmailCode = async (e) => {
    e?.preventDefault();
    if (!verificationCode.trim() || !pendingEmailObj) return;
    setIsProcessingEmail(true);
    try {
      await pendingEmailObj.attemptVerification({ code: verificationCode.trim() });
      await user.reload();
      sileo.success({ title: "Email verified & added successfully" });
      setIsAddEmailModalOpen(false);
      setNewEmailInput("");
      setVerificationCode("");
      setEmailVerificationStep("input");
      setPendingEmailObj(null);
    } catch (err) {
      console.error("Verification code error:", err);
      sileo.error({
        title: "Verification failed",
        description: err.errors?.[0]?.message || err.message,
      });
    } finally {
      setIsProcessingEmail(false);
    }
  };

  const handleSetPrimaryEmail = async (emailObj) => {
    if (!user || !emailObj) return;
    try {
      await user.update({ primaryEmailAddressId: emailObj.id });
      await user.reload();
      sileo.success({ title: "Primary email updated" });
    } catch (err) {
      sileo.error({
        title: "Failed to set primary email",
        description: err.errors?.[0]?.message || err.message,
      });
    }
  };

  const handleRemoveEmail = async (emailObj) => {
    if (!user || !emailObj) return;
    try {
      await destroyEmailAddressWithReverification(emailObj);
      await user.reload();
      sileo.success({ title: "Email removed" });
    } catch (err) {
      if (isReverificationCancelledError(err) || err?.code === "reverification_cancelled") {
        return;
      }
      console.error("Remove email error:", err);
      const isReverify =
        err.errors?.[0]?.code === "reverification_required" ||
        err.errors?.[0]?.code === "session_reverification_required" ||
        err.errors?.[0]?.message?.toLowerCase().includes("reverification") ||
        err.message?.toLowerCase().includes("reverification");
      if (isReverify && typeof openUserProfile === "function") {
        sileo.info({
          title: "Reverification required",
          description: "Please confirm your identity in the account manager.",
        });
        openUserProfile();
        return;
      }
      sileo.error({
        title: "Failed to remove email",
        description: err.errors?.[0]?.message || err.message,
      });
    }
  };

  const handleConnectOAuth = async (strategy) => {
    if (!user) return;
    try {
      const res = await createExternalAccountWithReverification({
        strategy,
        redirectUrl: window.location.href,
        redirect_url: window.location.href,
      });
      const url =
        res?.verification?.externalVerificationRedirectURL?.href ||
        res?.verification?.externalVerificationRedirectURL ||
        res?.externalVerificationRedirectURL?.href ||
        res?.externalVerificationRedirectURL;
      if (url) {
        window.location.href = typeof url === "string" ? url : url.toString();
      }
    } catch (err) {
      if (isReverificationCancelledError(err) || err?.code === "reverification_cancelled") {
        return;
      }
      console.error("Connect OAuth error:", err);
      const isReverify =
        err.errors?.[0]?.code === "reverification_required" ||
        err.errors?.[0]?.code === "session_reverification_required" ||
        err.errors?.[0]?.message?.toLowerCase().includes("reverification") ||
        err.message?.toLowerCase().includes("reverification");
      if (isReverify && typeof openUserProfile === "function") {
        sileo.info({
          title: "Reverification required",
          description: "Please confirm your identity in the account manager.",
        });
        openUserProfile();
        return;
      }
      sileo.error({
        title: "Connection failed",
        description: err.errors?.[0]?.message || err.message || "Failed to initiate provider connection.",
      });
    }
  };

  const handleConfirmDisconnectAccount = async () => {
    if (!accountToDisconnect) return;
    setIsDisconnecting(true);
    try {
      await destroyExternalAccountWithReverification(accountToDisconnect);
      await user.reload();
      sileo.success({ title: "Account disconnected" });
      setIsDisconnectModalOpen(false);
      setAccountToDisconnect(null);
    } catch (err) {
      if (isReverificationCancelledError(err) || err?.code === "reverification_cancelled") {
        return;
      }
      console.error("Disconnect account error:", err);
      const isReverify =
        err.errors?.[0]?.code === "reverification_required" ||
        err.errors?.[0]?.code === "session_reverification_required" ||
        err.errors?.[0]?.message?.toLowerCase().includes("reverification") ||
        err.message?.toLowerCase().includes("reverification");
      if (isReverify && typeof openUserProfile === "function") {
        setIsDisconnectModalOpen(false);
        sileo.info({
          title: "Reverification required",
          description: "Please confirm your identity in the account manager.",
        });
        openUserProfile();
        return;
      }
      sileo.error({
        title: "Cannot disconnect",
        description: err.errors?.[0]?.message || err.message || "You must have at least one authentication method.",
      });
    } finally {
      setIsDisconnecting(false);
    }
  };

  const handleEmailChange = (e) => {
    setEmail(e.target.value);
  };

  const handleSaveEmail = async () => {
    const trimmed = email.trim();
    if (!trimmed) return;
    localStorage.setItem("kriri-user-email", trimmed);
    playUiSound("toggle");
    sileo.success({ title: "Email saved" });
    if (user && typeof user.createEmailAddress === "function") {
      try {
        await user.createEmailAddress({ email: trimmed });
      } catch (err) {
        console.warn("Clerk email update note:", err.message);
      }
    }
  };

  const handleAvatarFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    try {
      if (typeof user.setProfileImage === "function") {
        await user.setProfileImage({ file });
        playUiSound("success");
        sileo.success({ title: "Profile picture updated" });
      }
    } catch (err) {
      console.error("Failed to update profile picture:", err);
      sileo.error({ title: "Upload failed", description: err.message });
    }
  };

  const isPersonalWorkspace = useMemo(() => {
    if (!organization) return true;
    const name = (organization.name || "").toLowerCase();
    const slug = (organization.slug || "").toLowerCase();
    return name.includes("personal") || slug.includes("personal") || !membership;
  }, [organization, membership]);

  const userRole = useMemo(() => {
    if (isPersonalWorkspace) return "personal_owner";
    const rawRole = (currentWorkspace?.role || membership?.role || "").toLowerCase();
    const isOwner =
      rawRole.includes("owner") ||
      rawRole === "org:admin" ||
      (currentWorkspace?.owner_id &&
        (String(currentWorkspace?.owner_id) === String(user?.id) ||
          String(currentWorkspace?.owner_id) === String(user?.publicMetadata?.userId)));
    if (isOwner) return "owner";
    if (rawRole.includes("admin")) return "admin";
    if (rawRole.includes("manager") || rawRole.includes("lead")) return "manager";
    if (rawRole.includes("viewer")) return "viewer";
    if (rawRole.includes("guest")) return "guest";
    return "member";
  }, [
    isPersonalWorkspace,
    membership?.role,
    currentWorkspace?.role,
    currentWorkspace?.owner_id,
    user?.id,
    user?.publicMetadata?.userId,
  ]);

  const isAdminOrOwner =
    userRole === "personal_owner" ||
    userRole === "owner" ||
    userRole === "admin" ||
    canManageWorkspaceSettings;

  // Role Gate: Redirect unauthorized members away from Usage & Limits, and default Guests to Profile
  useEffect(() => {
    if (activeTab === "usage" && !isAdminOrOwner) {
      const safeTab = isGuest ? "profile" : "organization";
      setActiveTab(safeTab);
      setSearchParams({ tab: safeTab }, { replace: true });
    }
  }, [activeTab, isAdminOrOwner, isGuest, setSearchParams]);

  useEffect(() => {
    if (isGuest && !searchParams.get("tab") && activeTab === "organization") {
      setActiveTab("profile");
      setSearchParams({ tab: "profile" }, { replace: true });
    }
  }, [isGuest, searchParams, activeTab, setSearchParams]);

  const [workspaceMembers, setWorkspaceMembers] = useState([]);
  const [selectedNewOwnerId, setSelectedNewOwnerId] = useState("");

  useEffect(() => {
    if (isLeaveWorkspaceModalOpen && (currentWorkspace?.id || organization?.id)) {
      const targetId = currentWorkspace?.id || organization?.id;
      api
        .get(`/workspaces/${targetId}/members`)
        .then((members) => {
          if (Array.isArray(members)) {
            setWorkspaceMembers(members);
          }
        })
        .catch((err) => {
          console.warn("Could not load workspace members for transfer:", err.message);
        });
    }
  }, [isLeaveWorkspaceModalOpen, currentWorkspace?.id, organization?.id]);

  const eligibleNewOwners = useMemo(() => {
    return workspaceMembers.filter((m) => {
      const isCurrent =
        String(m.id) === String(currentWorkspace?.owner_id) ||
        m.email?.toLowerCase() === primaryEmail?.toLowerCase() ||
        (user?.id && m.clerk_user_id === user.id);
      return !isCurrent;
    });
  }, [workspaceMembers, currentWorkspace?.owner_id, primaryEmail, user?.id]);

  const handleTransferAndLeaveWorkspace = async () => {
    if (!selectedNewOwnerId) return;
    setIsLeavingWorkspace(true);
    try {
      await api.post("/workspaces/current/transfer-ownership", {
        newOwnerId: selectedNewOwnerId,
        leaveWorkspace: true,
      });

      if (membership) {
        try {
          await membership.destroy();
        } catch (e) {
          console.warn("Clerk membership destroy note:", e.message);
        }
      }

      playUiSound("delete");
      sileo.success({
        title: "Ownership transferred",
        description: `Ownership transferred and you have left ${organization?.name || workspaceName || "the workspace"}.`,
      });
      setIsLeaveWorkspaceModalOpen(false);
      navigate("/dashboard");
      window.location.reload();
    } catch (err) {
      console.error("Failed to transfer ownership and leave:", err);
      sileo.error({
        title: "Transfer failed",
        description: err.message || "Could not transfer workspace ownership",
      });
    } finally {
      setIsLeavingWorkspace(false);
    }
  };

  const leaveModalContent = useMemo(() => {
    const wsName = organization?.name || workspaceName || "Workspace";
    if (isPersonalWorkspace) {
      return {
        title: "Cannot Leave Personal Workspace",
        message: "You cannot leave your personal workspace because you are the sole owner. Personal workspaces are permanently bound to your account. If you wish to delete your account entirely, navigate to the Danger Zone.",
        confirmText: "Understood",
        cancelText: null,
        isBlocked: true,
      };
    }
    if (userRole === "owner") {
      return {
        title: `Transfer Ownership of "${wsName}"`,
        message: `Notice: You are the Owner & Administrator of "${wsName}". You cannot leave this workspace without transferring ownership. Please select a team member to take over ownership before leaving.`,
        confirmText: isLeavingWorkspace ? "Transferring & Leaving..." : "Transfer Ownership & Leave Workspace",
        cancelText: "Cancel",
        isBlocked: false,
      };
    }
    if (userRole === "admin") {
      return {
        title: `Leave "${wsName}" as Administrator?`,
        message: `Notice: You are an Administrator of "${wsName}". Leaving will immediately revoke your management privileges over team members, workspace settings, integrations, and private boards.`,
        confirmText: isLeavingWorkspace ? "Leaving..." : "Confirm & Leave Workspace",
        cancelText: "Cancel",
        isBlocked: false,
      };
    }
    if (userRole === "manager") {
      return {
        title: `Leave "${wsName}" as Manager?`,
        message: `Notice: You are a Manager in "${wsName}". Leaving will remove your lead assignment on active milestones and sprint tasks you oversee. Teammates will need to reassign your managed projects.`,
        confirmText: isLeavingWorkspace ? "Leaving..." : "Confirm & Leave Workspace",
        cancelText: "Cancel",
        isBlocked: false,
      };
    }
    return {
      title: `Leave "${wsName}"?`,
      message: `Are you sure you want to remove yourself from "${wsName}"? You will immediately lose access to all projects, tasks, issues, and discussions within this workspace.`,
      confirmText: isLeavingWorkspace ? "Leaving..." : "Leave Workspace",
      cancelText: "Cancel",
      isBlocked: false,
    };
  }, [isPersonalWorkspace, userRole, organization?.name, workspaceName, isLeavingWorkspace]);

  const handleConfirmLeaveWorkspace = async () => {
    if (leaveModalContent.isBlocked) {
      setIsLeaveWorkspaceModalOpen(false);
      return;
    }
    setIsLeavingWorkspace(true);
    try {
      if (membership) {
        await membership.destroy();
      }
      playUiSound("delete");
      sileo.success({
        title: "Left workspace",
        description: `You have left ${organization?.name || "the workspace"}.`,
      });
      setIsLeaveWorkspaceModalOpen(false);
      navigate("/dashboard");
    } catch (err) {
      console.error("Failed to leave workspace:", err);
      sileo.error({
        title: "Action failed",
        description: err.message || "Could not leave workspace.",
      });
    } finally {
      setIsLeavingWorkspace(false);
    }
  };

  const handleCopyId = async (id) => {
    const success = await copyTextToClipboard(id);
    if (success) {
      setCopiedId(true);
      playUiSound("toggle");
      sileo.success({ title: "Copied to clipboard", description: id });
      setTimeout(() => setCopiedId(false), 2000);
    }
  };

  // Settings categories formatted for BoardUI DashboardSidebar sections
  const settingsSections = useMemo(() => {
    const workspaceTitle = organization?.name || "Workspace";
    const accountSection = {
      key: "account",
      title: "My Account",
      items: [
        {
          key: "quick-preferences",
          label: "Preferences",
          icon: RiEqualizer3Line,
          badge: "G S",
          onClick: () => {
            setIsMobileSidebarOpen(false);
            openPreferencesModal("general");
          },
          keywords:
            "theme appearance dark light color density sound shortcuts notifications first day format",
        },
        {
          key: "profile",
          label: "Account & Security",
          icon: RiUser3Line,
          href: "/settings?tab=profile",
          onClick: () => handleSelectTab("profile"),
          keywords:
            "name email avatar picture user account credentials title username google github oauth connected accounts security authentication login",
        },
        ...(isGuest
          ? [
              {
                key: "danger",
                label: "Danger Zone",
                icon: RiAlertLine,
                href: "/settings?tab=danger",
                onClick: () => handleSelectTab("danger"),
                keywords: "delete remove erase account permanent",
              },
            ]
          : []),
      ],
    };

    if (isGuest) {
      return [accountSection];
    }

    return [
      {
        key: "workspace",
        title: workspaceTitle,
        items: [
          {
            key: "organization",
            label: "Organization",
            icon: RiBuildingLine,
            href: "/settings?tab=organization",
            onClick: () => handleSelectTab("organization"),
            keywords:
              "organization workspace profile members team collaborators invite roles permissions defaults slug url",
          },
          {
            key: "agent",
            label: "Agent",
            icon: KririAgentIcon,
            href: "/settings?tab=agent",
            onClick: () => handleSelectTab("agent"),
            keywords:
              "agent ai persona instructions prompt customization memory personality tone rules",
          },
          ...(isAdminOrOwner
            ? [
                {
                  key: "usage",
                  label: "Usage & Limits",
                  icon: RiLineChartLine,
                  href: "/settings?tab=usage",
                  onClick: () => handleSelectTab("usage"),
                  keywords:
                    "usage limits tokens latency cost openrouter metrics models api gateway quota telemetry",
                },
              ]
            : []),
          {
            key: "danger",
            label: "Danger Zone",
            icon: RiAlertLine,
            href: "/settings?tab=danger",
            onClick: () => handleSelectTab("danger"),
            keywords: "delete remove erase workspace account permanent",
          },
        ],
      },
      accountSection,
    ];
  }, [organization?.name, isAdminOrOwner, isGuest, handleSelectTab]);

  const activeTabLabel = useMemo(() => {
    const match = settingsSections
      .flatMap((section) => section.items)
      .find((item) => item.key === activeTab);
    return match?.label || "Workspace Settings";
  }, [settingsSections, activeTab]);

  const renderSettingsBackHeader = (collapsedForMenu) => {
    const backBtn = (
      <AriaButton
        onPress={handleBack}
        aria-label="Back to workspace"
        className={
          collapsedForMenu
            ? "inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-2lg text-foreground-icon-secondary transition-colors outline-none hover:bg-background-secondary-hover hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring"
            : "inline-flex h-8 w-full min-w-0 cursor-pointer items-center gap-2 rounded-2lg px-2 text-body-medium text-text-secondary transition-colors outline-none hover:bg-background-secondary-hover hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring"
        }
      >
        <RiArrowLeftLine className="size-4 shrink-0" aria-hidden />
        {!collapsedForMenu && (
          <span className="truncate font-medium">Back to workspace</span>
        )}
      </AriaButton>
    );

    return collapsedForMenu ? (
      <TooltipTrigger>
        {backBtn}
        <Tooltip placement="right">Back to workspace</Tooltip>
      </TooltipTrigger>
    ) : (
      backBtn
    );
  };

  const settingsWorkspaceName =
    organization?.name || workspaceName || "Personal Workspace";
  const settingsWorkspaceInitial = settingsWorkspaceName.trim().charAt(0).toUpperCase() || "W";
  const settingsSidebarFooter = isSidebarCollapsed ? null : (
    <div className="rounded-xl border border-border-button-default bg-background-primary-default p-2.5 flex items-center gap-2.5">
      <div
        className="size-8 rounded-lg border flex items-center justify-center text-[13px] font-semibold shrink-0"
        style={{
          backgroundColor: "var(--kriri-accent-soft)",
          borderColor: "var(--kriri-accent-border)",
          color: "var(--kriri-accent-text)",
        }}
      >
        {settingsWorkspaceInitial}
      </div>
      <div className="min-w-0 flex flex-col">
        <span className="text-[12.5px] font-medium text-text-primary truncate leading-tight">
          {settingsWorkspaceName}
        </span>
        <span className="text-[11px] text-text-tertiary truncate leading-tight mt-0.5 capitalize">
          {organization ? `${userRole || "member"} role` : "Personal workspace"}
        </span>
      </div>
    </div>
  );

  const memberCode = useMemo(() => {
    const name = fullName || user?.fullName || `${firstName} ${lastName}`.trim() || "User";
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return (name.slice(0, 2) || "KR").toUpperCase();
  }, [fullName, user?.fullName, firstName, lastName]);

  const isAuditMock = typeof window !== "undefined" && import.meta.env.DEV && (window.__AUDIT_MOCK_AUTH__ || window.localStorage?.getItem("audit_mock_auth") === "true");

  if ((!isOrgLoaded || !isUserLoaded) && !isAuditMock) {
    return <SettingsSkeleton />;
  }

  const userInitials =
    user?.fullName
      ?.split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) ||
    firstName?.[0]?.toUpperCase() ||
    primaryEmail?.[0]?.toUpperCase() ||
    "U";

  const googleAccount = user?.externalAccounts?.find(
    (acc) => acc.provider === "google" || acc.verification?.strategy?.includes("google")
  );
  const githubAccount = user?.externalAccounts?.find(
    (acc) => acc.provider === "github" || acc.verification?.strategy?.includes("github")
  );

  return (
    <div
      className="min-h-screen md:fixed md:inset-0 md:w-screen md:h-[100dvh] z-50 flex flex-col md:flex-row bg-[var(--background,#fbfbfb)] dark:bg-[var(--background,#000000)] text-text-primary select-none md:overflow-hidden transition-colors"
      style={{ backgroundColor: "var(--background)" }}
    >
      {/* Mobile Top Header — minimal Linear-style: [Sidebar] < Section */}
      <div
        className="md:hidden sticky top-0 z-30 shrink-0 bg-background-full border-b border-separator-border"
        style={{ paddingTop: "max(env(safe-area-inset-top, 0px), 8px)" }}
      >
        <div className="flex h-11 items-center gap-1 px-3">
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen(true)}
            aria-label="Open settings menu"
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-foreground-icon-secondary transition-colors hover:bg-background-secondary-hover hover:text-text-primary"
          >
            <RiSideBarLine className="size-[18px]" aria-hidden />
          </button>
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex min-w-0 cursor-pointer items-center gap-0.5 rounded-lg px-1.5 py-1 text-body-medium text-text-primary transition-colors hover:bg-background-secondary-hover"
          >
            <RiArrowLeftSLine
              className="size-4 shrink-0 text-foreground-icon-tertiary"
              aria-hidden
            />
            <span className="truncate font-semibold">{activeTabLabel}</span>
          </button>
        </div>
      </div>

      {/* BoardUI Floating Desktop Settings Sidebar */}
      <div className="hidden md:flex shrink-0 p-2 pe-0">
        <DashboardSidebar
          collapsed={isSidebarCollapsed}
          onCollapsedChange={setIsSidebarCollapsed}
          items={[]}
          sections={settingsSections}
          selected={activeTab}
          quickSearchLabel="Search settings"
          quickSearchShortcut=""
          userMenu={renderSettingsBackHeader(isSidebarCollapsed)}
          footer={settingsSidebarFooter}
        />
      </div>

      {/* Mobile Drawer using BoardUI DashboardSidebar */}
      {isMobileSidebarOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[100] h-[100dvh] md:hidden">
            <div
              className="fixed inset-0 h-[100dvh] touch-none overscroll-none bg-black/25 dark:bg-black/55 transition-opacity"
              onClick={() => setIsMobileSidebarOpen(false)}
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
                onClose={() => setIsMobileSidebarOpen(false)}
                items={[]}
                sections={settingsSections}
                selected={activeTab}
                quickSearchLabel="Search settings"
                quickSearchShortcut=""
                userMenu={renderSettingsBackHeader(false)}
                footer={null}
                className="h-full"
              />
            </div>
          </div>,
          document.body,
        )}

      {/* ======================= MAIN CONTENT AREA (DIRECT ON CANVAS) ======================= */}
      <main className="flex-1 flex flex-col min-w-0 min-h-0 md:h-full md:overflow-hidden relative z-0 bg-transparent">
        <div className="flex-1 md:h-full md:overflow-y-auto px-4 py-5 pb-[calc(env(safe-area-inset-bottom,0px)+32px)] sm:px-8 sm:py-8 lg:px-10 lg:py-8">
          <div className="w-full space-y-6 md:space-y-8">
          {/* ========================================================================= */}
          {/* 2. ACCOUNT: PROFILE TAB (Personalized for Kriri)                          */}
          {/* ========================================================================= */}
          {activeTab === "profile" && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="hidden sm:block">
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
                  Profile
                </h1>
                <p className="text-[13px] text-zinc-500 dark:text-[#8a8f98] mt-1">
                  Manage your personal identity, engineering credentials, and workspace role in Kriri.
                </p>
              </div>

              {/* Embedded Clerk UserProfile with Custom Workspace Page */}
              <div
                data-org-nav-open={isProfileNavOpen ? "true" : "false"}
                onClickCapture={(e) => {
                  if (isProfileNavOpen && e.target.closest?.(".cl-navbarButton")) {
                    setTimeout(() => setIsProfileNavOpen(false), 60);
                  }
                }}
                className="relative w-full settings-clerk-container settings-org-slide-container"
              >
                {user && isUserLoaded && (
                  <>
                    {/* Small mobile sidebar opener positioned inside the main Account card */}
                    <button
                      type="button"
                      onClick={() => setIsProfileNavOpen((prev) => !prev)}
                      aria-label="Toggle account menu"
                      className="sm:hidden absolute top-3 left-3 z-30 flex size-8 cursor-pointer items-center justify-center rounded-lg border border-border-button-default bg-background-primary-default text-foreground-icon-secondary shadow-2xs transition-colors hover:bg-background-secondary-hover hover:text-text-primary"
                    >
                      <RiSideBarLine className="size-4" aria-hidden />
                    </button>

                    {/* Click-outside closer inside the card container */}
                    {isProfileNavOpen && (
                      <div
                        aria-hidden="true"
                        onClick={() => setIsProfileNavOpen(false)}
                        className="sm:hidden absolute inset-0 z-10 rounded-2xl bg-black/25 transition-opacity"
                      />
                    )}
                  </>
                )}
                {!isUserLoaded ? (
                  <div aria-busy className="border border-border rounded-2xl bg-surface p-6 flex flex-col gap-4">
                    <div className="flex items-center gap-4">
                      <Skeleton shape="circle" className="size-14 shrink-0" />
                      <div className="flex flex-col gap-2">
                        <Skeleton shape="text" className="w-24 h-4" />
                        <Skeleton className="w-32 h-6 rounded-md" />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                      <div className="flex flex-col gap-1.5">
                        <Skeleton shape="text" className="w-20 h-3" />
                        <Skeleton className="w-full h-8 rounded-md" />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <Skeleton shape="text" className="w-20 h-3" />
                        <Skeleton className="w-full h-8 rounded-md" />
                      </div>
                    </div>
                  </div>
                ) : !user ? (
                  <div className="border border-border rounded-2xl bg-surface p-12 text-center space-y-3">
                    <p className="text-[13.5px] font-medium text-foreground">Sign-in Required</p>
                    <p className="text-[12px] text-text-muted">
                      Please sign in to access your personal profile and workspace credentials.
                    </p>
                  </div>
                ) : (
                  <UserProfile
                    routing="hash"
                    appearance={{
                      elements: {
                        rootBox: "w-full max-w-none shadow-none",
                        cardBox: "w-full max-w-none shadow-none flex flex-col sm:flex-row gap-0 items-stretch",
                        card: "flex-1 min-w-0 w-full shadow-none border border-border bg-surface rounded-2xl overflow-hidden",
                        navbar: "w-full sm:w-[200px] shrink-0 bg-transparent border-none p-0 m-0",
                        navbarButton: "text-text-muted hover:text-foreground",
                        navbarButtonActive: "text-foreground font-medium",
                        pageScrollBox: "p-4 sm:p-8 bg-transparent scrollbar-none [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]",
                        profileSectionContent: "flex-wrap gap-2.5",
                        profileSectionPrimaryButton: "shrink-0",
                        organizationPreviewTextContainer: "min-w-0",
                        organizationPreviewMainIdentifier: "break-words",
                        scrollBox: "scrollbar-none [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]",
                        footer: "hidden",
                      },
                    }}
                  >
                    <UserProfile.Page label="account" />
                    <UserProfile.Page
                      label="Workspace"
                      url="workspace"
                      labelIcon={<Building size={16} />}
                    >
                      <div className="space-y-6 animate-in fade-in duration-200 pb-16">
                        <div className="pb-4 border-b border-border-subtle">
                          <h3 className="text-[15px] font-semibold text-foreground tracking-tight">
                            Workspace Profile
                          </h3>
                          <p className="text-[12px] text-text-muted mt-0.5">
                            Configure your role and handle within this Kriri workspace.
                          </p>
                        </div>

                        <div className="space-y-1">
                          <div className="pt-2 pb-2">
                            <h4 className="text-[13px] font-semibold text-foreground">
                              Role & Identity
                            </h4>
                          </div>

                          <div className="divide-y divide-border-subtle border-t border-b border-border-subtle">
                            {/* 1. Title & Role */}
                            <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="space-y-0.5 max-w-sm">
                                <span className="text-[13px] font-medium text-foreground block">
                                  Title
                                </span>
                                <span className="text-[11.5px] text-text-muted block">
                                  Your job title or workspace role
                                </span>
                              </div>
                              <input
                                type="text"
                                aria-label="Job title"
                                value={jobTitle}
                                onChange={handleJobTitleChange}
                                onBlur={handleSaveJobTitle}
                                onKeyDown={(e) => e.key === "Enter" && e.target.blur()}
                                placeholder="Software engineer"
                                className="h-8 px-2.5 rounded-lg bg-surface-hover border border-border text-[12px] text-foreground placeholder:text-text-muted focus:outline-none focus:border-accent w-full sm:w-60 transition-colors shrink-0"
                              />
                            </div>

                            {/* 2. Username */}
                            <div className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                              <div className="space-y-0.5 max-w-sm">
                                <span className="text-[13px] font-medium text-foreground block">
                                  Username
                                </span>
                                <span className="text-[11.5px] text-text-muted block">
                                  Used for team mentions, comments, and project assignment tags
                                </span>
                              </div>
                              <div className="flex flex-col items-start sm:items-end w-full sm:w-auto">
                                <div className="relative w-full sm:w-60 shrink-0">
                                  <input
                                    type="text"
                                    aria-label="Username"
                                    value={username}
                                    onChange={handleUsernameChange}
                                    onBlur={handleSaveUsername}
                                    onKeyDown={(e) => e.key === "Enter" && e.target.blur()}
                                    placeholder="cyruskjones"
                                    className={`w-full h-8 px-2.5 pr-7 rounded-lg bg-surface-hover border text-[12px] text-foreground placeholder:text-text-muted focus:outline-none transition-colors ${
                                      usernameStatus.status === "taken"
                                        ? "border-red-500/60 focus:border-red-500"
                                        : usernameStatus.status === "available"
                                        ? "border-emerald-500/60 focus:border-emerald-500"
                                        : "border-border focus:border-accent"
                                    }`}
                                  />
                                  {usernameStatus.status === "checking" && (
                                    <div className="absolute right-2 top-1/2 -translate-y-1/2">
                                      <div className="w-3.5 h-3.5 border-2 border-zinc-400 border-t-transparent rounded-full animate-spin" />
                                    </div>
                                  )}
                                  {usernameStatus.status === "available" && (
                                    <Check size={13} className="absolute right-2 top-1/2 -translate-y-1/2 text-emerald-500" />
                                  )}
                                  {usernameStatus.status === "taken" && (
                                    <AlertCircle size={13} className="absolute right-2 top-1/2 -translate-y-1/2 text-red-500" />
                                  )}
                                </div>

                                {usernameStatus.status === "taken" && (
                                  <div className="w-full sm:w-60 mt-2 p-2 rounded-lg bg-red-500/5 dark:bg-red-500/10 border border-red-500/20 text-left space-y-1.5 animate-in fade-in duration-150">
                                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-red-600 dark:text-red-400">
                                      <AlertCircle size={12} className="shrink-0" />
                                      <span>@{username} is already taken</span>
                                    </div>
                                    {usernameStatus.suggestions.length > 0 && (
                                      <div>
                                        <span className="text-[10.5px] text-zinc-500 dark:text-zinc-400 block mb-1">
                                          Available suggestions:
                                        </span>
                                        <div className="flex flex-wrap gap-1">
                                          {usernameStatus.suggestions.map((sug) => (
                                            <button
                                              key={sug}
                                              type="button"
                                              onClick={() => handleApplySuggestion(sug)}
                                              className="px-2 py-0.5 rounded text-[10.5px] font-mono font-medium bg-[#5e6ad2]/10 hover:bg-[#5e6ad2]/20 text-[#5e6ad2] dark:text-[#818cf8] border border-[#5e6ad2]/25 transition-all cursor-pointer"
                                              title={`Use @${sug}`}
                                            >
                                              @{sug}
                                            </button>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {usernameStatus.status === "available" && username !== initialUsernameRef.current && (
                                  <div className="w-full sm:w-60 mt-1 text-left sm:text-right">
                                    <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                                      <Check size={11} strokeWidth={2.5} /> @{username} is available
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Workspace Access */}
                        <div className="space-y-1">
                          <div className="pt-2 pb-2">
                            <h4 className="text-[13px] font-semibold text-foreground">
                              Workspace Access
                            </h4>
                          </div>
                          <div className="divide-y divide-border-subtle border-t border-b border-border-subtle">
                            <div className="py-3.5 flex items-center justify-between gap-3">
                              <div className="space-y-0.5 max-w-sm">
                                <span className="text-[13px] font-medium text-foreground block">
                                  Leave Workspace
                                </span>
                                <span className="text-[11.5px] text-text-muted block">
                                  Remove yourself and relinquish your membership in this workspace.
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => setIsLeaveWorkspaceModalOpen(true)}
                                className="text-[12.5px] font-medium text-red-500 hover:text-red-400 transition-colors cursor-pointer shrink-0"
                              >
                                Leave workspace
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </UserProfile.Page>
                    <UserProfile.Page label="security" />
                  </UserProfile>
                )}
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* 4. WORKSPACE: ORGANIZATION (Identity, Members, Settings)                  */}
          {/* ========================================================================= */}
          {(activeTab === "organization" || activeTab === "general" || activeTab === "members") && (
            isGuest ? (
              <RoleAccessNotice
                role={authoritativeRole || "Guest"}
                variant="restricted"
                featureName="Workspace settings"
              />
            ) : (
            <div className="space-y-6">
              <div className="hidden sm:block">
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
                  Organization
                </h1>
                <p className="text-[13px] text-text-muted mt-1">
                  Manage team identity, collaborators, access governance, and workspace defaults.
                </p>
              </div>

              {isReadOnly && (
                <RoleAccessNotice
                  role={authoritativeRole}
                  variant="banner"
                  featureName="workspace settings"
                />
              )}

              {!isOrgLoaded ? (
                <div aria-busy className="border border-border rounded-2xl bg-surface p-6 flex flex-col gap-4">
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-10 rounded-xl shrink-0" />
                    <div className="flex flex-col gap-2">
                      <Skeleton shape="text" className="w-28 h-4" />
                      <Skeleton shape="text" className="w-40 h-3" />
                    </div>
                  </div>
                  <Skeleton className="w-full h-8 rounded-md" />
                </div>
              ) : !organization ? (
                <div className="space-y-6">
                  <div className="border border-border rounded-2xl bg-surface p-8 text-center space-y-4 shadow-xs">
                    <div className="w-12 h-12 rounded-2xl bg-[var(--accent)]/10 text-[var(--accent)] flex items-center justify-center mx-auto">
                      <Users size={22} />
                    </div>
                    <div className="space-y-1 max-w-md mx-auto">
                      <h3 className="text-base font-semibold text-foreground">Personal Workspace</h3>
                      <p className="text-[12.5px] text-text-muted leading-relaxed">
                        You are currently in a personal single-user workspace. Convert or switch to an Organization to invite collaborators, manage roles, and share projects.
                      </p>
                    </div>
                    <Button
                      variant="primary"
                      size="medium"
                      onClick={() => openCreateOrganization?.() || navigate("/team")}
                      className="rounded-xl text-[12.5px]"
                    >
                      <Plus size={14} />
                      <span>Create Organization</span>
                    </Button>
                  </div>

                  <div className="border border-[var(--kriri-card-border,var(--border))] bg-[var(--kriri-card-bg,var(--surface))] rounded-2xl p-6 sm:p-8 shadow-[var(--kriri-card-shadow)]">
                    <WorkspaceGeneralSettings
                      currentWorkspace={currentWorkspace}
                      onWorkspaceUpdated={(updated) => {
                        setCurrentWorkspace(updated);
                        if (updated?.name) {
                          setWorkspaceName(updated.name);
                        }
                      }}
                      isAdminOrOwner={isAdminOrOwner}
                      organization={organization}
                    />
                  </div>
                </div>
              ) : (
                <div
                  data-org-nav-open={isOrgNavOpen ? "true" : "false"}
                  onClickCapture={(e) => {
                    if (isOrgNavOpen && e.target.closest?.(".cl-navbarButton")) {
                      setTimeout(() => setIsOrgNavOpen(false), 60);
                    }
                  }}
                  className="relative w-full settings-clerk-container settings-org-slide-container"
                >
                  {/* Small mobile sidebar opener positioned inside the main Organization card */}
                  <button
                    type="button"
                    onClick={() => setIsOrgNavOpen((prev) => !prev)}
                    aria-label="Toggle organization menu"
                    className="sm:hidden absolute top-3 left-3 z-30 flex size-8 cursor-pointer items-center justify-center rounded-lg border border-border-button-default bg-background-primary-default text-foreground-icon-secondary shadow-2xs transition-colors hover:bg-background-secondary-hover hover:text-text-primary"
                  >
                    <RiSideBarLine className="size-4" aria-hidden />
                  </button>

                  {/* Click-outside closer without blocking clicks on Clerk's navbar links */}
                  {isOrgNavOpen && (
                    <div
                      aria-hidden="true"
                      onClick={() => setIsOrgNavOpen(false)}
                      className="sm:hidden absolute inset-0 z-10 rounded-2xl bg-black/25 transition-opacity"
                    />
                  )}

                  <OrganizationProfile
                    routing="hash"
                    appearance={{
                      elements: {
                        rootBox: "w-full max-w-none shadow-none",
                        cardBox: "w-full max-w-none shadow-none flex flex-col sm:flex-row gap-0 items-stretch",
                        card: "flex-1 min-w-0 w-full shadow-none border border-border bg-surface rounded-2xl overflow-hidden",
                        navbar: "w-full sm:w-[200px] shrink-0 bg-transparent border-none p-0 m-0",
                        navbarButton: "text-text-muted hover:text-foreground",
                        navbarButtonActive: "text-foreground font-medium",
                        pageScrollBox: "p-6 sm:p-8 bg-transparent scrollbar-none [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]",
                        scrollBox: "scrollbar-none [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]",
                        footer: "hidden",
                      },
                    }}
                  >
                    <OrganizationProfile.Page
                      label="Settings"
                      url="workspace-settings"
                      labelIcon={<SlidersHorizontal size={16} />}
                    >
                      <WorkspaceGeneralSettings
                        currentWorkspace={currentWorkspace}
                        onWorkspaceUpdated={(updated) => {
                          setCurrentWorkspace(updated);
                          if (updated?.name) {
                            setWorkspaceName(updated.name);
                          }
                        }}
                        isAdminOrOwner={isAdminOrOwner}
                        organization={organization}
                      />
                    </OrganizationProfile.Page>
                  </OrganizationProfile>
                </div>
              )}
            </div>
            )
          )}

          {/* ========================================================================= */}
          {/* 5. WORKSPACE: AGENT PERSONALIZATION                                       */}
          {/* ========================================================================= */}
          {activeTab === "agent" && (
            isGuest ? (
              <RoleAccessNotice
                role={authoritativeRole || "Guest"}
                variant="restricted"
                featureName="Kriri AI Agent settings"
              />
            ) : (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground flex items-center gap-2">
                  <KririAgentIcon size={22} className="text-[#5e6ad2]" />
                  <span>Agent</span>
                </h1>
                <p className="text-[13px] text-text-muted mt-1">
                  Personalize how Kriri Agent reasons, communicates, and collaborates with your team.
                </p>
              </div>

              {isReadOnly && (
                <RoleAccessNotice
                  role={authoritativeRole}
                  variant="banner"
                  featureName="AI Agent configuration"
                />
              )}

              <fieldset disabled={isReadOnly} className={isReadOnly ? "pointer-events-none opacity-75" : "contents"}>

              <ClerkCard
                title="Agent Configuration"
                description="Configure persona parameters, system instructions, and autonomous capabilities."
                badge={
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Online & Active
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsAIAssistantOpen(true)}
                      className="h-8 px-2.5 rounded-lg bg-surface-hover hover:bg-black/[0.06] dark:hover:bg-white/[0.08] text-foreground border border-border text-[11.5px] font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <KririAgentIcon size={13} />
                      <span>Open Agent</span>
                    </button>
                  </div>
                }
              >
                {/* 1. Communication & Persona */}
                <ClerkSection
                  title="Communication & Persona"
                  description="Control how the agent formats responses, explanations, and action proposals."
                >
                  <ClerkRow
                    title="Response Style"
                    description="Tone and formatting depth for suggestions, summaries, and action plans."
                  >
                    <ClerkSelect
                      value={agentTone}
                      onChange={(e) => {
                        setAgentTone(e.target.value);
                        playUiSound("toggle");
                      }}
                      options={[
                        { value: "concise", label: "Concise & Direct (Linear speed)" },
                        { value: "collaborative", label: "Collaborative & Detailed" },
                        { value: "technical", label: "Technical & Rigorous" },
                      ]}
                      minWidth="min-w-[240px]"
                    />
                  </ClerkRow>
                </ClerkSection>

                {/* 2. Custom Workspace Instructions */}
                <div className="space-y-1">
                  <div className="pt-3 pb-2 flex items-center justify-between">
                    <div>
                      <h4 className="text-[13px] font-semibold text-foreground">
                        Custom Workspace Instructions
                      </h4>
                      <p className="text-[11.5px] text-text-muted mt-0.5 leading-relaxed">
                        Project tech stack, coding standards, naming conventions, and team guidelines.
                      </p>
                    </div>
                    <span className="text-[11px] font-mono text-text-muted">
                      {agentInstructions.length}/1000
                    </span>
                  </div>

                  <div className="border-t border-b border-border-subtle py-3.5 space-y-3">
                    <textarea
                      aria-label="Agent custom instructions"
                      rows={3}
                      maxLength={1000}
                      value={agentInstructions}
                      onChange={(e) => setAgentInstructions(e.target.value)}
                      placeholder="e.g. We use React 19 with Tailwind CSS. Propose concise modular components, adhere to TypeScript strictness, and format PR descriptions with bulleted verification checklists..."
                      className="w-full h-22 p-2.5 rounded-lg bg-surface-hover border border-border text-[12px] text-foreground placeholder:text-text-muted focus:outline-none focus:ring-1 focus:ring-[var(--accent)] resize-none transition-colors"
                    />

                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] text-text-muted font-medium mr-1 flex items-center gap-1">
                          <Wand2 size={12} />
                          Quick insert:
                        </span>
                        {[
                          { label: "+ React & Tailwind", text: " Use React functional components with Tailwind CSS utility classes." },
                          { label: "+ Strict TypeScript", text: " Provide type-safe interfaces for all data structures and props." },
                          { label: "+ Bulleted summaries", text: " Format all plans and PR descriptions with punchy bullet points." },
                          { label: "+ Architecture first", text: " Provide high-level system diagrams before writing implementation details." },
                        ].map((chip) => (
                          <button
                            key={chip.label}
                            type="button"
                            onClick={() => {
                              setAgentInstructions((prev) => {
                                const trimmed = prev.trim();
                                return trimmed ? `${trimmed}${chip.text}` : chip.text.trim();
                              });
                              playUiSound("toggle");
                            }}
                            className="px-2 py-0.5 rounded text-[11px] font-medium bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] text-foreground transition-colors cursor-pointer"
                          >
                            {chip.label}
                          </button>
                        ))}
                      </div>
                      {agentInstructions && (
                        <button
                          type="button"
                          onClick={() => setAgentInstructions("")}
                          className="text-[11px] text-text-muted hover:text-red-500 transition-colors cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* 3. Autonomous Capabilities */}
                <ClerkSection
                  title="Autonomous Capabilities"
                  description="Configure proactive reasoning behaviors and workflow automation triggers."
                >
                  <ClerkRow
                    title="Milestone Decomposition"
                    description="Proactively propose actionable subtasks, issue breakdowns, and estimated story points."
                  >
                    <ClerkSwitch
                      checked={agentAutoSubtasks}
                      onChange={() => {
                        setAgentAutoSubtasks(!agentAutoSubtasks);
                        playUiSound("toggle");
                      }}
                      ariaLabel="Milestone Decomposition"
                    />
                  </ClerkRow>

                  <ClerkRow
                    title="System Architecture & Blueprints"
                    description="Generate Mermaid dataflow diagrams, entity-relationship schemas, and module contracts."
                  >
                    <ClerkSwitch
                      checked={agentArchBlueprints}
                      onChange={() => {
                        setAgentArchBlueprints(!agentArchBlueprints);
                        playUiSound("toggle");
                      }}
                      ariaLabel="System Architecture & Blueprints"
                    />
                  </ClerkRow>

                  <ClerkRow
                    title="Interactive Clarifying Decisions"
                    description="Surface structured multiple-choice decision cards when requests have ambiguous architectural trade-offs."
                  >
                    <ClerkSwitch
                      checked={agentClarifyingDecisions}
                      onChange={() => {
                        setAgentClarifyingDecisions(!agentClarifyingDecisions);
                        playUiSound("toggle");
                      }}
                      ariaLabel="Interactive Clarifying Decisions"
                    />
                  </ClerkRow>

                  <ClerkRow
                    title="Risk & Bottleneck Flagging"
                    description="Highlight blocked task dependencies, overdue milestones, and workload hotspots in workspace audits."
                  >
                    <ClerkSwitch
                      checked={agentProactiveRisk}
                      onChange={() => {
                        setAgentProactiveRisk(!agentProactiveRisk);
                        playUiSound("toggle");
                      }}
                      ariaLabel="Risk & Bottleneck Flagging"
                    />
                  </ClerkRow>
                </ClerkSection>

                {/* 4. Reasoning & Context */}
                <ClerkSection
                  title="Reasoning & Context"
                  description="Control model inference depth and long-term conversation continuity."
                >
                  <ClerkRow
                    title="Reasoning Depth"
                    description="Select inference depth for chat, planning, and task generation."
                  >
                    <ClerkSelect
                      value={agentReasoningDepth}
                      onChange={(e) => {
                        setAgentReasoningDepth(e.target.value);
                        playUiSound("toggle");
                      }}
                      options={[
                        { value: "balanced", label: "Balanced (Fast)" },
                        { value: "deep", label: "Deep Reasoning" },
                      ]}
                    />
                  </ClerkRow>

                  <ClerkRow
                    title="Cross-Session Context Memory"
                    description="Retain contextual project decisions and architectural guidelines across separate chat sessions."
                  >
                    <ClerkSwitch
                      checked={agentMemory}
                      onChange={() => {
                        setAgentMemory(!agentMemory);
                        playUiSound("toggle");
                      }}
                      ariaLabel="Cross-Session Context Memory"
                    />
                  </ClerkRow>
                </ClerkSection>

                {/* 5. Telemetry Link (Admin/Owner only) */}
                {isAdminOrOwner && (
                  <ClerkSection>
                    <ClerkRow
                      title="Usage & Limits Telemetry"
                      description="Monitor live token consumption, average inference latency, and OpenRouter model routing."
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectTab("usage")}
                        className="h-8 px-3 rounded-lg bg-surface-hover hover:bg-black/[0.06] dark:hover:bg-white/[0.08] text-foreground border border-border text-[12px] font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>View Usage</span>
                        <ChevronRight size={13} />
                      </button>
                    </ClerkRow>
                  </ClerkSection>
                )}
              </ClerkCard>
              </fieldset>

              {/* ACTION BUTTONS */}
              {!isReadOnly && (
                <div className="pt-2 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleResetAgent}
                    className="flex items-center gap-1.5 px-3 py-2 text-[12.5px] font-medium text-text-muted hover:text-foreground transition-colors cursor-pointer"
                  >
                    <RotateCcw size={13} />
                    <span>Reset to defaults</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="primary"
                      size="small"
                      onClick={handleSaveAgent}
                      disabled={isSavingAgent}
                      loading={isSavingAgent}
                      className="h-9 px-4 text-[13px] rounded-lg"
                    >
                      {isSavingAgent ? (
                        <span>Saving...</span>
                      ) : agentSavedSuccess ? (
                        <>
                          <Check size={14} />
                          <span>Saved</span>
                        </>
                      ) : (
                        <span>Save changes</span>
                      )}
                    </Button>
                  </div>
                </div>
              )}
            </div>
            )
          )}

          {/* ========================================================================= */}
          {/* 5b. WORKSPACE: USAGE & LIMITS (Telemetry & Gateway Metrics)               */}
          {/* ========================================================================= */}
          {activeTab === "usage" && isAdminOrOwner && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div>
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
                  Usage & Limits
                </h1>
                <p className="text-[13px] text-zinc-500 dark:text-[#8a8f98] mt-1">
                  Monitor live token consumption, model routing, and OpenRouter API metrics.
                </p>
              </div>

              <AISettingsView />
            </div>
          )}

          {/* ========================================================================= */}
          {/* 8. WORKSPACE & ACCOUNT: DANGER ZONE                                       */}
          {/* ========================================================================= */}
          {activeTab === "danger" && (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
                  Danger Zone
                </h1>
                <p className="text-[13px] text-text-muted mt-1">
                  Irreversible actions for workspace removal and personal account deletion.
                </p>
              </div>

              <ClerkCard
                title="Danger Zone"
                description="Irreversible actions for workspace removal and personal account deletion."
              >
                <ClerkSection>
                  {!isGuest && isAdminOrOwner && (
                    <ClerkRow
                      title="Delete Workspace"
                      description="Permanently destroy this workspace along with all issues, projects, and milestones."
                    >
                      <button
                        type="button"
                        onClick={handleDeleteWorkspaceClick}
                        className="text-red-500 hover:text-red-600 dark:text-red-400 dark:hover:text-red-300 text-[12.5px] font-medium transition-colors cursor-pointer shrink-0"
                      >
                        Delete workspace
                      </button>
                    </ClerkRow>
                  )}

                  <ClerkRow
                    title="Delete Account"
                    description="Permanently delete your profile, user credentials, and personal workspaces."
                  >
                    <button
                      type="button"
                      onClick={() => setIsDeleteAccountModalOpen(true)}
                      className="text-red-500 hover:text-red-600 dark:text-red-400 dark:hover:text-red-300 text-[12.5px] font-medium transition-colors cursor-pointer shrink-0"
                    >
                      Delete account
                    </button>
                  </ClerkRow>
                </ClerkSection>
              </ClerkCard>
            </div>
          )}
          </div>
        </div>
      </main>

      <Suspense fallback={null}>
        {isAIAssistantOpen && (
          <AIAssistantModal
            isOpen={isAIAssistantOpen}
            onClose={() => {
              setIsAIAssistantOpen(false);
              setSelectedConversationId(null);
            }}
            selectedConversationId={selectedConversationId}
          />
        )}
      </Suspense>

      {/* Confirmation Modals */}
      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDeleteWorkspace}
        title={`Delete "${workspaceName || organization?.name || "Workspace"}"`}
        message="Are you sure you want to permanently delete this workspace? This will remove all associated projects, tasks, issues, and team data. This action cannot be undone."
        confirmMatchText={workspaceName || organization?.name || "Software Development"}
        confirmText={isDeletingWorkspace ? "Deleting..." : "Delete Workspace"}
        cancelText="Cancel"
        isDanger={true}
      />

      <ConfirmModal
        isOpen={isDeleteAccountModalOpen}
        onClose={() => setIsDeleteAccountModalOpen(false)}
        onConfirm={handleConfirmDeleteAccount}
        title="Delete Your Account"
        message="Are you sure you want to delete your entire account? This will permanently delete your user profile, personal workspaces, projects, tasks, and data from the database. This action is irreversible."
        confirmMatchText={userEmail || "delete my account"}
        confirmText={isDeletingAccount ? "Deleting..." : "Delete Account"}
        cancelText="Cancel"
        isDanger={true}
      />

      {/* Leave / Transfer Workspace Modal */}
      <Modal
        size="md"
        isOpen={isLeaveWorkspaceModalOpen}
        onOpenChange={(open) => {
          setIsLeaveWorkspaceModalOpen(open);
          if (!open) setSelectedNewOwnerId("");
        }}
      >
        <ModalHeader
          title={
            isPersonalWorkspace
              ? "Cannot Leave Personal Workspace"
              : userRole === "owner"
              ? `Transfer Ownership of "${organization?.name || workspaceName || "Workspace"}"`
              : `Leave "${organization?.name || workspaceName || "Workspace"}"`
          }
        />
        <ModalBody>
          {isPersonalWorkspace ? (
            <p className="text-body-2-regular text-text-secondary leading-relaxed">
              You cannot leave your personal workspace because you are the sole owner. Personal workspaces are permanently bound to your account. If you wish to delete your account entirely, navigate to the Danger Zone.
            </p>
          ) : userRole === "owner" ? (
            <div className="space-y-4">
              <p className="text-body-2-regular text-text-secondary leading-relaxed">
                Notice: You are the <span className="font-semibold text-text-primary">Owner & Administrator</span> of{" "}
                <span className="font-semibold text-text-primary">"{organization?.name || workspaceName || "Software Development"}"</span>.
                You cannot leave this workspace without transferring ownership. Please select a team member to take over ownership before leaving.
              </p>

              {eligibleNewOwners.length > 0 ? (
                <div className="space-y-2">
                  <label className="text-caption-1-medium text-text-primary block">
                    Select new workspace owner:
                  </label>
                  <div className="relative">
                    <select
                      aria-label="New workspace owner"
                      value={selectedNewOwnerId}
                      onChange={(e) => setSelectedNewOwnerId(e.target.value)}
                      className="w-full h-10 pl-3 pr-8 rounded-xl bg-background-secondary-default border border-border-button-default text-body-2-regular text-text-primary focus:outline-none focus:border-border-focus-ring appearance-none cursor-pointer"
                    >
                      <option value="" disabled className="bg-background-full text-text-tertiary">
                        -- Choose a team member --
                      </option>
                      {eligibleNewOwners.map((m) => (
                        <option
                          key={m.id}
                          value={m.id}
                          className="bg-background-full text-text-primary"
                        >
                          {m.name || m.email} ({m.role || "Member"})
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      size={14}
                      className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-text-tertiary"
                    />
                  </div>
                  <p className="text-caption-1-regular text-text-tertiary">
                    The selected member will be granted full Owner & Administrator privileges over this workspace.
                  </p>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-status-yellow-background border border-separator-border text-caption-1-regular text-status-yellow-text leading-relaxed">
                  There are currently no other members in this workspace to transfer ownership to. To leave, invite a colleague from the Members directory first, or permanently delete the workspace from the Danger Zone.
                </div>
              )}
            </div>
          ) : (
            <p className="text-body-2-regular text-text-secondary leading-relaxed">
              {leaveModalContent.message}
            </p>
          )}
        </ModalBody>
        <ModalFooter>
          {isPersonalWorkspace ? (
            <Button
              variant="primary"
              size="medium"
              onClick={() => setIsLeaveWorkspaceModalOpen(false)}
            >
              Understood
            </Button>
          ) : userRole === "owner" ? (
            eligibleNewOwners.length > 0 ? (
              <>
                <Button
                  variant="secondary"
                  size="medium"
                  onClick={() => {
                    setIsLeaveWorkspaceModalOpen(false);
                    setSelectedNewOwnerId("");
                  }}
                >
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  size="medium"
                  disabled={!selectedNewOwnerId || isLeavingWorkspace}
                  onClick={handleTransferAndLeaveWorkspace}
                >
                  {isLeavingWorkspace
                    ? "Transferring & Leaving..."
                    : selectedNewOwnerId
                    ? "Transfer Ownership & Leave"
                    : "Select Member to Transfer"}
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="secondary"
                  size="medium"
                  onClick={() => setIsLeaveWorkspaceModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="secondary"
                  size="medium"
                  onClick={() => {
                    setIsLeaveWorkspaceModalOpen(false);
                    navigate("/team");
                  }}
                >
                  Invite Members
                </Button>
                <Button
                  variant="danger"
                  size="medium"
                  onClick={() => {
                    setIsLeaveWorkspaceModalOpen(false);
                    handleSelectTab("danger");
                  }}
                >
                  Delete Workspace
                </Button>
              </>
            )
          ) : (
            <>
              <Button
                variant="secondary"
                size="medium"
                onClick={() => setIsLeaveWorkspaceModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="medium"
                disabled={isLeavingWorkspace}
                onClick={handleConfirmLeaveWorkspace}
              >
                {isLeavingWorkspace ? "Leaving..." : "Confirm & Leave Workspace"}
              </Button>
            </>
          )}
        </ModalFooter>
      </Modal>
      {/* Disconnect Account Confirm Modal */}
      <ConfirmModal
        isOpen={isDisconnectModalOpen}
        onClose={() => {
          setIsDisconnectModalOpen(false);
          setAccountToDisconnect(null);
        }}
        onConfirm={handleConfirmDisconnectAccount}
        title={`Disconnect ${accountToDisconnect?.provider ? (accountToDisconnect.provider.charAt(0).toUpperCase() + accountToDisconnect.provider.slice(1)) : "Connected"} Account`}
        message={`Are you sure you want to disconnect ${accountToDisconnect?.emailAddress || accountToDisconnect?.username || "this provider"} from your Kriri account? You won't be able to sign in using this method unless you reconnect it.`}
        confirmText={isDisconnecting ? "Disconnecting..." : "Disconnect Account"}
        cancelText="Cancel"
        isDanger={true}
      />

      <WorkspaceGlobalShortcuts
        onToggleSidebar={() => setIsSidebarCollapsed((prev) => !prev)}
        onToggleAgent={() => setIsAIAssistantOpen((prev) => !prev)}
        dataScopeKey={organization?.id ? `${organization.id}_${user?.id || "guest"}` : user?.id || "personal"}
      />
    </div>
  );
}
