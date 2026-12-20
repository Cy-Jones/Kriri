import { useState, useEffect } from "react";
import { useOrganization, useUser } from "@clerk/react";
import { AnimatePresence, motion } from "motion/react";
import {
  RiFolder3Line,
  RiPriceTag3Line,
  RiSparkling2Line,
  RiUserLine,
} from "@remixicon/react";
import { api } from "../lib/api";
import posthog from "../lib/posthog";
import { playUiSound } from "../lib/sound";
import StatusPicker, { getStatusIcon } from "./StatusPicker";
import PriorityPicker, { getPriorityIcon } from "./PriorityPicker";
import LeadPicker from "./LeadPicker";
import LabelPicker from "./LabelPicker";
import { Button } from "@/components/base/buttons/button";
import { CloseButton } from "@/components/base/buttons/close-button";
import { Modal } from "@/components/base/modal/modal";
import { Select, SelectItem } from "@/components/base/select/select";
import { Switch } from "@/components/base/switch/switch";
import { cx } from "@/utils/cx";

const PILL_CLASS =
  "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-border-button-default bg-background-primary-default px-2.5 text-caption-1-medium text-text-primary shadow-2xs transition-colors hover:bg-background-secondary-hover outline-none";

export default function CreateTaskModal({
  isOpen,
  onClose,
  onTaskCreated,
  initialProjectId,
  initialStatus,
}) {
  const { organization } = useOrganization();
  const { user } = useUser();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState(initialStatus || "Todo");
  const [priority, setPriority] = useState("Medium");
  const [assignee, setAssignee] = useState(null);
  const [labels, setLabels] = useState([]);
  const [availableMembers, setAvailableMembers] = useState([]);
  const [activePicker, setActivePicker] = useState(null);
  const [createMore, setCreateMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState(initialProjectId || "");

  // AI Task Generation State
  const [showAiPrompt, setShowAiPrompt] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTitle("");
      setDescription("");
      setStatus(initialStatus || "Todo");
      setPriority("Medium");
      setAssignee(null);
      setLabels([]);
      setActivePicker(null);

      api
        .get("/projects")
        .then((data) => {
          const list = Array.isArray(data) ? data : [];
          setProjects(list);
          if (list.length > 0 && !projectId) {
            setProjectId(initialProjectId || list[0].id);
          }
        })
        .catch((err) => console.error("Failed to fetch projects", err));

      if (organization?.id) {
        api
          .get(`/workspaces/${organization.id}/members`)
          .then((data) => setAvailableMembers(Array.isArray(data) ? data : []))
          .catch((err) => console.error("Failed to load members", err));
      } else if (user) {
        setAvailableMembers([
          {
            id: user.id || "personal",
            name: user.fullName || "User",
            email: user.primaryEmailAddress?.emailAddress || "",
            avatar_url: user.imageUrl,
          },
        ]);
      }
    }
  }, [isOpen, initialProjectId, initialStatus, organization?.id, user]);

  const handleGenerateWithAi = async () => {
    if (!aiPrompt.trim() || aiLoading) return;
    setAiLoading(true);
    try {
      const res = await api.post("/ai/tasks/generate", {
        prompt: aiPrompt,
        project_id: projectId,
      });

      if (res.proposal) {
        setTitle(res.proposal.title || "");
        let desc = res.proposal.description || "";
        if (res.proposal.subtasks && res.proposal.subtasks.length > 0) {
          desc +=
            "\n\n### Subtasks\n" +
            res.proposal.subtasks.map((s) => `- [ ] ${s}`).join("\n");
        }
        if (
          res.proposal.acceptance_criteria &&
          res.proposal.acceptance_criteria.length > 0
        ) {
          desc +=
            "\n\n### Acceptance Criteria\n" +
            res.proposal.acceptance_criteria.map((c) => `- [ ] ${c}`).join("\n");
        }
        setDescription(desc);
        if (res.proposal.priority) {
          setPriority(res.proposal.priority);
        }
        setShowAiPrompt(false);
        setAiPrompt("");
        playUiSound("chime");
      }
    } catch (err) {
      console.error("AI Task Generation error:", err);
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !projectId) return;

    setLoading(true);
    try {
      const newTask = await api.post("/tasks", {
        title,
        description,
        status,
        priority,
        project_id: projectId,
        assignee_id: assignee?.id ?? null,
      });
      if (onTaskCreated) onTaskCreated(newTask);
      playUiSound("success");
      posthog.capture("task_created", { project_id: projectId });

      if (createMore) {
        setTitle("");
        setDescription("");
        setActivePicker(null);
      } else {
        setTitle("");
        setDescription("");
        setStatus("Todo");
        setPriority("Medium");
        setAssignee(null);
        setLabels([]);
        setActivePicker(null);
        onClose();
      }
    } catch (error) {
      console.error("Failed to create task:", error);
    } finally {
      setLoading(false);
    }
  };

  const selectedProject = projects.find((p) => String(p.id) === String(projectId));

  return (
    <Modal
      size="2xl"
      isOpen={Boolean(isOpen)}
      onOpenChange={(open) => {
        if (!open) onClose?.();
      }}
      aria-label="Create issue"
      className="max-h-[calc(100vh-3rem)] md:h-[85vh] gap-0 py-0 text-text-primary"
    >
      <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
        {/* Top Bar */}
        <div className="flex min-w-0 items-center justify-between gap-3 border-b border-separator-border px-5 py-3.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Select
              aria-label="Project"
              size="sm"
              variant="compact"
              selectedKey={projectId ? String(projectId) : null}
              onSelectionChange={(key) => {
                if (key != null) setProjectId(Number(key));
              }}
              placeholder="Select project"
              className="min-w-0 max-w-[300px]"
              triggerClassName="max-w-full rounded-lg border-border-button-default bg-background-secondary-default px-2.5 py-1 text-caption-1-medium text-text-primary shadow-none hover:bg-background-secondary-hover"
              popoverClassName="max-w-[360px]"
              renderValue={() => (
                <span className="flex min-w-0 items-center gap-1.5">
                  <RiFolder3Line className="size-3.5 shrink-0 text-foreground-icon-tertiary" />
                  <span className="truncate">
                    {selectedProject
                      ? selectedProject.identifier
                        ? `${selectedProject.identifier} — ${selectedProject.name}`
                        : selectedProject.name
                      : "Select project"}
                  </span>
                </span>
              )}
            >
              {projects.map((p) => (
                <SelectItem
                  key={String(p.id)}
                  id={String(p.id)}
                  textValue={p.identifier ? `${p.identifier} ${p.name}` : p.name}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {p.identifier && (
                      <span className="shrink-0 text-caption-1-medium text-text-tertiary tabular-nums">
                        {p.identifier}
                      </span>
                    )}
                    <span className="truncate text-body-2-medium text-text-primary">
                      {p.name}
                    </span>
                  </span>
                </SelectItem>
              ))}
            </Select>

            <span className="hidden text-caption-1-medium text-text-tertiary sm:inline">
              New issue
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant={showAiPrompt ? "primary" : "secondary"}
              size="small"
              leadingIcon={RiSparkling2Line}
              onClick={() => setShowAiPrompt((prev) => !prev)}
              className="rounded-lg"
            >
              AI Generate
            </Button>
            <CloseButton size="sm" aria-label="Close" onClick={onClose} />
          </div>
        </div>

        {/* AI Prompt Input Bar */}
        <AnimatePresence>
          {showAiPrompt && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{
                opacity: 0,
                y: -6,
                transition: { duration: 0.14, ease: [0.22, 1, 0.36, 1] },
              }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col gap-2.5 border-b border-separator-border bg-background-secondary-default px-5 py-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-caption-1-medium text-text-primary">
                  <RiSparkling2Line className="size-3.5 text-accent-500" />
                  Describe what you want to build
                </span>
                <span className="text-caption-1-regular text-text-tertiary">
                  Generates title, subtasks & acceptance criteria
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="e.g. Implement OAuth2 login with JWT rotation and session tests"
                  className="h-9 flex-1 rounded-xl border border-border-button-default bg-background-primary-default px-3 text-body-2-regular text-text-primary outline-none transition-colors placeholder:text-text-placeholder focus:border-border-focus-ring"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleGenerateWithAi();
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="primary"
                  size="small"
                  loading={aiLoading}
                  onClick={handleGenerateWithAi}
                  disabled={aiLoading || !aiPrompt.trim()}
                  className="rounded-lg"
                >
                  {aiLoading ? "Generating..." : "Generate"}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Body */}
        <div className="custom-scrollbar flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-6 py-5">
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Issue title"
            className="w-full border-none bg-transparent text-title-2-semibold text-text-primary outline-none placeholder:text-text-placeholder"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add description, context, or acceptance criteria..."
            className="min-h-[148px] w-full flex-1 resize-none border-none bg-transparent text-body-2-regular text-text-primary outline-none placeholder:text-text-placeholder"
          />

          {/* Metadata Pills */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {/* Status picker */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setActivePicker(activePicker === "status" ? null : "status")
                }
                className={cx(
                  PILL_CLASS,
                  activePicker === "status" && "bg-background-secondary-hover"
                )}
              >
                {getStatusIcon(status)}
                <span>{status}</span>
              </button>
              {activePicker === "status" && (
                <StatusPicker
                  value={status}
                  onChange={setStatus}
                  onClose={() => setActivePicker(null)}
                />
              )}
            </div>

            {/* Priority picker */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setActivePicker(
                    activePicker === "priority" ? null : "priority"
                  )
                }
                className={cx(
                  PILL_CLASS,
                  activePicker === "priority" && "bg-background-secondary-hover"
                )}
              >
                {getPriorityIcon(priority)}
                <span>{priority === "No priority" ? "Priority" : priority}</span>
              </button>
              {activePicker === "priority" && (
                <PriorityPicker
                  value={priority}
                  onChange={setPriority}
                  onClose={() => setActivePicker(null)}
                />
              )}
            </div>

            {/* Assignee picker */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setActivePicker(
                    activePicker === "assignee" ? null : "assignee"
                  )
                }
                className={cx(
                  PILL_CLASS,
                  activePicker === "assignee" && "bg-background-secondary-hover"
                )}
              >
                {assignee ? (
                  <>
                    {assignee.avatar_url ? (
                      <img
                        src={assignee.avatar_url}
                        alt={assignee.name || assignee.email || "Assignee"}
                        className="size-4 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex size-4 shrink-0 items-center justify-center rounded-full bg-accent-500 text-[9px] font-semibold text-white">
                        {(assignee.name || assignee.email || "U")[0].toUpperCase()}
                      </div>
                    )}
                    <span>
                      {assignee.name ||
                        assignee.username ||
                        assignee.email?.split("@")[0]}
                    </span>
                  </>
                ) : (
                  <>
                    <RiUserLine className="size-3.5 shrink-0 text-foreground-icon-tertiary" />
                    <span>Assignee</span>
                  </>
                )}
              </button>
              {activePicker === "assignee" && (
                <LeadPicker
                  value={assignee}
                  onChange={setAssignee}
                  onClose={() => setActivePicker(null)}
                  availableMembers={availableMembers}
                />
              )}
            </div>

            {/* Labels picker */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setActivePicker(activePicker === "labels" ? null : "labels")
                }
                className={cx(
                  PILL_CLASS,
                  activePicker === "labels" && "bg-background-secondary-hover"
                )}
              >
                <RiPriceTag3Line className="size-3.5 shrink-0 text-foreground-icon-tertiary" />
                <span>
                  {labels.length > 0
                    ? labels.length === 1
                      ? labels[0]
                      : `${labels.length} labels`
                    : "Labels"}
                </span>
              </button>
              {activePicker === "labels" && (
                <LabelPicker
                  selectedLabels={labels}
                  onChange={setLabels}
                  onClose={() => setActivePicker(null)}
                />
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-separator-border px-5 py-3.5">
          <Switch
            size="sm"
            isSelected={createMore}
            onChange={setCreateMore}
            className="text-caption-1-medium text-text-secondary"
          >
            Create more
          </Switch>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="small"
              onClick={onClose}
              className="rounded-lg"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="small"
              disabled={loading || !title.trim()}
              loading={loading}
              className="rounded-lg"
            >
              {loading ? "Creating..." : "Create issue"}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
