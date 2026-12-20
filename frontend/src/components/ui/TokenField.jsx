import {
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  RiCheckboxCircleLine,
  RiFilter3Line,
  RiFolderLine,
  RiTerminalLine,
  RiUser3Line,
} from "@remixicon/react";
import {
  TokenInput,
  fromText,
  toText,
} from "@/components/base/token-input/token-input";
import { api } from "../../lib/api";

const TOKEN_ICON_BY_TYPE = {
  project: RiFolderLine,
  task: RiCheckboxCircleLine,
  member: RiUser3Line,
  command: RiTerminalLine,
  filter: RiFilter3Line,
};

/**
 * Returns the Remix Icon component associated with a token entity type.
 */
export function getTokenIcon(type) {
  return TOKEN_ICON_BY_TYPE[type] || RiUser3Line;
}

/**
 * Attaches icons to suggestion items built by `buildMentionSuggestions` or slash presets.
 */
export function attachTriggerIcons(items, fallbackType = null) {
  return (items || []).map((item) => ({
    ...item,
    icon: item.icon || getTokenIcon(item.entityType || fallbackType),
  }));
}

/**
 * Re-attaches icons and tones to tokens parsed from serialized string text.
 */
function hydrateValueFromString(text, triggers = []) {
  const parsed = fromText(text || "");
  const iconLookup = new Map();
  const toneByType = new Map();

  for (const trigger of triggers || []) {
    if (trigger.type) {
      toneByType.set(trigger.type, trigger.tone || "neutral");
    }
    if (Array.isArray(trigger.items)) {
      for (const item of trigger.items) {
        const type = item.entityType || trigger.type;
        const val = String(item.entityId ?? item.id ?? "");
        if (type && val && item.icon) {
          iconLookup.set(`${type}:${val}`, item.icon);
        }
      }
    }
  }

  return parsed.map((segment) => {
    if (typeof segment !== "object" || segment === null) return segment;
    const key = `${segment.type}:${segment.value}`;
    const icon = iconLookup.get(key) || getTokenIcon(segment.type);
    const tone =
      toneByType.get(segment.type) ||
      (segment.type === "command" || segment.type === "filter" ? "accent" : "neutral");
    const triggerChar =
      segment.type === "command" || segment.type === "filter" ? "/" : "@";

    return {
      ...segment,
      data: {
        ...(segment.data || {}),
        icon,
        tone,
        trigger: triggerChar,
      },
    };
  });
}

/**
 * Loads workspace members, projects, and tasks for `@` mention triggers while
 * respecting route fetch isolation (`lazy: true` defers fetches until triggered).
 */
export function useWorkspaceTokenSources({
  organizationId,
  canViewTeam = true,
  initialMembers = null,
  initialProjects = null,
  initialTasks = null,
  includeMembers = true,
  includeProjects = true,
  includeTasks = true,
  lazy = false,
} = {}) {
  const [activated, setActivated] = useState(!lazy);
  const [fetchedMembers, setFetchedMembers] = useState([]);
  const [fetchedProjects, setFetchedProjects] = useState([]);
  const [fetchedTasks, setFetchedTasks] = useState([]);

  const hasInitialMembers = Array.isArray(initialMembers) && initialMembers.length > 0;
  const hasInitialProjects = Array.isArray(initialProjects) && initialProjects.length > 0;
  const hasInitialTasks = Array.isArray(initialTasks) && initialTasks.length > 0;

  const ensureLoaded = useCallback(() => {
    setActivated(true);
  }, []);

  useLayoutEffect(() => {
    if (!activated) return undefined;
    let active = true;
    const controller = new AbortController();

    const loadSources = async () => {
      const requests = [];

      if (includeMembers && canViewTeam && organizationId && !hasInitialMembers) {
        requests.push(
          api
            .get(`/workspaces/${organizationId}/members`, { signal: controller.signal })
            .then((res) => {
              const list = Array.isArray(res) ? res : res?.data?.members || res?.members || [];
              if (active && list.length > 0) setFetchedMembers(list);
            })
            .catch(() => {}),
        );
      }

      if (includeProjects && !hasInitialProjects) {
        requests.push(
          api
            .get("/projects", { signal: controller.signal })
            .then((res) => {
              const list = Array.isArray(res) ? res : res?.data?.projects || res?.projects || [];
              if (active && list.length > 0) setFetchedProjects(list);
            })
            .catch(() => {}),
        );
      }

      if (includeTasks && !hasInitialTasks) {
        requests.push(
          api
            .get("/tasks", { signal: controller.signal })
            .then((res) => {
              const list = Array.isArray(res) ? res : res?.data?.tasks || res?.tasks || [];
              if (active && list.length > 0) setFetchedTasks(list);
            })
            .catch(() => {}),
        );
      }

      await Promise.all(requests);
    };

    loadSources();
    return () => {
      active = false;
      controller.abort();
    };
  }, [
    activated,
    organizationId,
    canViewTeam,
    includeMembers,
    includeProjects,
    includeTasks,
    hasInitialMembers,
    hasInitialProjects,
    hasInitialTasks,
  ]);

  const members = hasInitialMembers
    ? initialMembers
    : fetchedMembers.length > 0
      ? fetchedMembers
      : (() => {
          if (!includeMembers || !canViewTeam || !organizationId) return [];
          const cached = api.getCached(`/workspaces/${organizationId}/members`);
          return Array.isArray(cached) ? cached : cached?.data?.members || [];
        })();

  const projects = hasInitialProjects
    ? initialProjects
    : fetchedProjects.length > 0
      ? fetchedProjects
      : (() => {
          if (!includeProjects) return [];
          const cached = api.getCached("/projects");
          if (Array.isArray(cached)) return cached;
          if (Array.isArray(cached?.projects)) return cached.projects;
          const summary = api.getCached("/workspaces/current/summary");
          return Array.isArray(summary?.recentProjects) ? summary.recentProjects : [];
        })();

  const tasks = hasInitialTasks
    ? initialTasks
    : fetchedTasks.length > 0
      ? fetchedTasks
      : (() => {
          if (!includeTasks) return [];
          const cached = api.getCached("/tasks");
          return Array.isArray(cached) ? cached : cached?.tasks || [];
        })();

  return { members, projects, tasks, ensureLoaded };
}

/**
 * Controlled string wrapper around BoardUI `<TokenInput>`. Syncs serialized
 * `[@label](type:value)` strings seamlessly with external string state without
 * cursor jumps or lost token metadata.
 */
export default function TokenField({
  value = "",
  onChange,
  onSubmit,
  submitShortcut = "enter",
  multiline = true,
  triggers = [],
  placeholder,
  ariaLabel,
  isDisabled = false,
  autoFocus = false,
  className = "",
  menuClassName = "",
  onActivateSources,
  onEscape,
  ref,
}) {
  const innerRef = useRef(null);
  const triggersRef = useRef(triggers);

  useLayoutEffect(() => {
    triggersRef.current = triggers;
  });

  const [initialValue] = useState(() =>
    hydrateValueFromString(value || "", triggers),
  );

  // Sync external string updates (clear, draft switch, voice input, file attach)
  useLayoutEffect(() => {
    const handle = innerRef.current;
    if (!handle) return;
    const currentText = toText(handle.getValue());
    const nextText = value || "";
    if (currentText !== nextText) {
      handle.setValue(hydrateValueFromString(nextText, triggersRef.current));
    }
  }, [value]);

  const handleValueChange = useCallback(
    (nextVal) => {
      onChange?.(toText(nextVal));
    },
    [onChange],
  );

  const handleSubmit = useCallback(
    (submittedVal) => {
      onSubmit?.(toText(submittedVal));
    },
    [onSubmit],
  );

  useImperativeHandle(
    ref,
    () => ({
      get element() {
        return innerRef.current?.element ?? null;
      },
      focus: (options) => {
        onActivateSources?.();
        innerRef.current?.focus(options);
      },
      insert: (content, options) => innerRef.current?.insert(content, options),
      openTrigger: (char = "@") => {
        onActivateSources?.();
        return innerRef.current?.openTrigger(char) ?? false;
      },
      clear: () => innerRef.current?.clear(),
      getValue: () => innerRef.current?.getValue() ?? [],
    }),
    [onActivateSources],
  );

  return (
    <div
      className="min-w-0 w-full"
      onFocusCapture={() => onActivateSources?.()}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.defaultPrevented) {
          onEscape?.(e);
        }
      }}
    >
      <TokenInput
        ref={innerRef}
        defaultValue={initialValue}
        onValueChange={handleValueChange}
        onSubmit={handleSubmit}
        submitShortcut={submitShortcut}
        multiline={multiline}
        tokenDeletion="whole"
        copy="codec"
        triggers={triggers}
        placeholder={placeholder}
        aria-label={ariaLabel}
        isDisabled={isDisabled}
        autoFocus={autoFocus}
        className={className}
        menuClassName={menuClassName}
      />
    </div>
  );
}
