import { useState, useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useUser, useOrganization } from "@clerk/react";
import {
  RiAddLine,
  RiArrowRightLine,
  RiCalendarCheckLine,
  RiCalendarEventLine,
  RiCloseLine,
  RiFlag2Line,
  RiFolder3Line,
  RiGroupLine,
  RiPriceTag3Line,
  RiUserStarLine,
} from "@remixicon/react";
import { CloseButton } from "@/components/base/buttons/close-button";
import { Button } from "@/components/base/buttons/button";
import { Modal } from "@/components/base/modal/modal";
import { api } from "../lib/api";
import posthog from "../lib/posthog";
import { sileo } from "sileo";
import { playUiSound } from "../lib/sound";
import DatePicker from "./DatePicker";
import LabelPicker from "./LabelPicker";
import LeadPicker from "./LeadPicker";
import MemberPicker from "./MemberPicker";
import PriorityPicker, { getPriorityIcon } from "./PriorityPicker";
import HealthPicker, { getHealthIcon } from "./HealthPicker";
import StatusPicker, {
  getStatusIcon,
  PROJECT_STATUS_OPTIONS,
} from "./StatusPicker";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/registry/components/breadcrumb/breadcrumb";
import { cx } from "@/utils/cx";

const PILL_CLASS =
  "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-border-button-default bg-background-primary-default px-2.5 text-caption-1-medium text-text-primary shadow-2xs transition-colors hover:bg-background-secondary-hover outline-none";

const PillTooltip = ({ text, show, children }) => {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      className="relative flex"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
    >
      {children}
      <AnimatePresence>
        {show && hovered && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{
              opacity: 0,
              scale: 0.96,
              transition: { duration: 0.08, ease: "easeOut" },
            }}
            transition={{ duration: 0.14, delay: 0.12, ease: "easeOut" }}
            style={{ transformOrigin: "top center" }}
            className="pointer-events-none absolute top-[calc(100%+6px)] left-1/2 z-[60] -translate-x-1/2 whitespace-nowrap rounded-md border border-border-button-default bg-background-primary-default px-2 py-1 text-caption-1-regular text-text-secondary shadow-dropdown"
          >
            {text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const loadDraft = () => {
  try {
    const saved = localStorage.getItem("kriri_project_draft");
    if (saved) return JSON.parse(saved);
  } catch (e) {
    console.error("Failed to load project draft", e);
  }
  return null;
};

export default function CreateProjectModal({
  isOpen,
  onClose,
  onProjectCreated,
}) {
  const { user } = useUser();
  const { organization } = useOrganization();

  const draft = loadDraft();

  const [name, setName] = useState(draft?.name ?? "");
  const [description, setDescription] = useState(draft?.description ?? "");
  const [shortSummary, setShortSummary] = useState(draft?.shortSummary ?? "");
  const [availableMembers, setAvailableMembers] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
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
            role: "Owner",
          },
        ]);
      }
    }
  }, [isOpen, organization?.id, user]);

  // Status, Priority, Health
  const [status, setStatus] = useState(draft?.status ?? "Planned");
  const [priority, setPriority] = useState(draft?.priority ?? "No priority");
  const [health, setHealth] = useState(draft?.health ?? "On Track");

  // Project metadata pills
  const [lead, setLead] = useState(draft?.lead ?? null);
  const [members, setMembers] = useState(draft?.members ?? []);
  const [startDate, setStartDate] = useState(draft?.startDate ?? null);
  const [targetDate, setTargetDate] = useState(draft?.targetDate ?? null);
  const [labels, setLabels] = useState(draft?.labels ?? []);
  const [milestones, setMilestones] = useState(draft?.milestones ?? []);

  // Popovers
  const [activePicker, setActivePicker] = useState(null);

  // Milestone composer
  const [isCreatingMilestone, setIsCreatingMilestone] = useState(false);
  const [milestoneName, setMilestoneName] = useState("");
  const [milestoneDesc, setMilestoneDesc] = useState("");
  const [milestoneTargetDate, setMilestoneTargetDate] = useState(null);

  useEffect(() => {
    const draftData = {
      name,
      description,
      shortSummary,
      status,
      priority,
      health,
      lead,
      members,
      startDate,
      targetDate,
      labels,
      milestones,
    };
    localStorage.setItem("kriri_project_draft", JSON.stringify(draftData));
  }, [
    name,
    description,
    shortSummary,
    status,
    priority,
    health,
    lead,
    members,
    startDate,
    targetDate,
    labels,
    milestones,
  ]);

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    if (!name.trim()) {
      sileo.warning({
        title: "Project name required",
        description: "The project name cannot be empty.",
      });
      return;
    }
    setSubmitting(true);
    try {
      const finalDescription = shortSummary
        ? `${shortSummary}\n\n${description}`.trim()
        : description.trim();

      const data = await api.post("/projects", {
        name,
        description: finalDescription,
        status,
        priority,
        health,
        start_date: startDate,
        due_date: targetDate,
        labels,
        lead,
        members,
        milestones,
      });

      onProjectCreated(data);
      posthog.capture("project_created", { project_id: data.id });

      localStorage.removeItem("kriri_project_draft");
      setName("");
      setDescription("");
      setShortSummary("");
      setStatus("Planned");
      setPriority("No priority");
      setHealth("On Track");
      setLead(null);
      setMembers([]);
      setStartDate(null);
      setTargetDate(null);
      setLabels([]);
      setMilestones([]);

      onClose();
      playUiSound("success");
      sileo.success({
        title: "Project created",
        description: `"${data.name}" has been created successfully.`,
      });
    } catch (err) {
      console.error("Error creating project:", err);
      sileo.error({
        title: "Failed to create project",
        description: err.message || "An unexpected error occurred.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddMilestone = () => {
    if (!milestoneName.trim()) return;
    setMilestones([
      ...milestones,
      {
        name: milestoneName.trim(),
        desc: milestoneDesc.trim(),
        date: milestoneTargetDate,
      },
    ]);
    setMilestoneName("");
    setMilestoneDesc("");
    setMilestoneTargetDate(null);
    setIsCreatingMilestone(false);
  };

  const handleRemoveMilestone = (idx) => {
    setMilestones(milestones.filter((_, i) => i !== idx));
  };

  useEffect(() => {
    if (!isOpen || !activePicker) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setActivePicker(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [isOpen, activePicker]);

  const hasDraftContent = Boolean(
    name.trim() ||
      description.trim() ||
      shortSummary.trim() ||
      labels.length > 0 ||
      members.length > 0 ||
      startDate ||
      targetDate ||
      milestones.length > 0
  );

  return (
    <Modal
      size="2xl"
      isOpen={Boolean(isOpen)}
      onOpenChange={(open) => {
        if (!open) {
          setActivePicker(null);
          onClose?.();
        }
      }}
      isKeyboardDismissDisabled={Boolean(activePicker)}
      aria-label="New project"
      className="max-h-[calc(100vh-3rem)] md:h-[85vh] gap-0 py-0 text-text-primary"
    >
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-separator-border px-5 py-3.5">
        <Breadcrumb className="-ml-1.5">
          <BreadcrumbList maxItems={4} className="flex-nowrap">
            <BreadcrumbItem key="workspace">
              <span className="inline-flex min-h-6 items-center gap-1.5 rounded-full px-1.5 text-caption-1-medium text-text-secondary">
                <RiFolder3Line className="size-3.5 text-foreground-icon-tertiary" />
                <span>Workspace</span>
              </span>
            </BreadcrumbItem>
            <BreadcrumbItem key="new-project">
              <BreadcrumbSeparator />
              <BreadcrumbPage className="text-caption-1-semibold text-text-primary">
                New project
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="flex items-center gap-2">
          <CloseButton size="sm" aria-label="Close" onClick={onClose} />
        </div>
      </div>

      {/* Main Content Area */}
      <div className="custom-scrollbar flex-1 overflow-y-auto overflow-x-hidden px-6 py-5">
        <form
          id="create-project-form"
          onSubmit={handleSubmit}
          className="flex min-h-full flex-col gap-3"
        >
          <div className="flex flex-col gap-1.5">
            <input
              autoFocus
              type="text"
              aria-label="Project title"
              placeholder="Project title"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border-none bg-transparent text-title-1-semibold text-text-primary outline-none placeholder:text-text-placeholder"
            />
            <input
              type="text"
              aria-label="Project short summary"
              placeholder="Add a brief summary of this project..."
              value={shortSummary}
              onChange={(e) => setShortSummary(e.target.value)}
              className="w-full border-none bg-transparent text-body-2-regular text-text-secondary outline-none placeholder:text-text-placeholder"
            />
          </div>

          {/* Metadata Pills Row */}
          <div className="flex flex-wrap items-center gap-2 py-1">
            {/* Status Pill */}
            <div className="relative">
              <PillTooltip
                text="Set project status"
                show={activePicker !== "status"}
              >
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
              </PillTooltip>
              {activePicker === "status" && (
                <StatusPicker
                  value={status}
                  options={PROJECT_STATUS_OPTIONS}
                  onChange={setStatus}
                  onClose={() => setActivePicker(null)}
                />
              )}
            </div>

            {/* Priority Pill */}
            <div className="relative">
              <PillTooltip
                text="Set project priority"
                show={activePicker !== "priority"}
              >
                <button
                  type="button"
                  onClick={() =>
                    setActivePicker(
                      activePicker === "priority" ? null : "priority"
                    )
                  }
                  className={cx(
                    PILL_CLASS,
                    activePicker === "priority" &&
                      "bg-background-secondary-hover"
                  )}
                >
                  {getPriorityIcon(priority)}
                  <span>
                    {priority === "No priority" ? "Priority" : priority}
                  </span>
                </button>
              </PillTooltip>
              {activePicker === "priority" && (
                <PriorityPicker
                  value={priority}
                  onChange={setPriority}
                  onClose={() => setActivePicker(null)}
                />
              )}
            </div>

            {/* Lead Pill */}
            <div className="relative">
              <PillTooltip
                text="Assign project lead"
                show={activePicker !== "lead"}
              >
                <button
                  type="button"
                  onClick={() =>
                    setActivePicker(activePicker === "lead" ? null : "lead")
                  }
                  className={cx(
                    PILL_CLASS,
                    activePicker === "lead" && "bg-background-secondary-hover"
                  )}
                >
                  {lead ? (
                    <>
                      {lead.avatar_url ? (
                        <img
                          src={lead.avatar_url}
                          alt={lead.name || lead.email || "Lead"}
                          className="size-4 shrink-0 rounded-full object-cover"
                        />
                      ) : (
                        <div className="flex size-4 shrink-0 items-center justify-center rounded-full bg-accent-500 text-[9px] font-semibold text-white">
                          {(lead.name || lead.email || "U")[0].toUpperCase()}
                        </div>
                      )}
                      <span>
                        {lead.name || lead.email?.split("@")[0] || "Lead"}
                      </span>
                    </>
                  ) : (
                    <>
                      <RiUserStarLine className="size-3.5 shrink-0 text-foreground-icon-tertiary" />
                      <span>Lead</span>
                    </>
                  )}
                </button>
              </PillTooltip>
              {activePicker === "lead" && (
                <LeadPicker
                  value={lead}
                  onChange={setLead}
                  onClose={() => setActivePicker(null)}
                  availableMembers={availableMembers}
                />
              )}
            </div>

            {/* Members Pill */}
            <div className="relative">
              <PillTooltip
                text="Add project members"
                show={activePicker !== "members"}
              >
                <button
                  type="button"
                  onClick={() =>
                    setActivePicker(
                      activePicker === "members" ? null : "members"
                    )
                  }
                  className={cx(
                    PILL_CLASS,
                    activePicker === "members" &&
                      "bg-background-secondary-hover"
                  )}
                >
                  <RiGroupLine className="size-3.5 shrink-0 text-foreground-icon-tertiary" />
                  <span>
                    {members.length > 0
                      ? `${members.length} member${members.length === 1 ? "" : "s"}`
                      : "Members"}
                  </span>
                </button>
              </PillTooltip>
              {activePicker === "members" && (
                <MemberPicker
                  onClose={() => setActivePicker(null)}
                  onSelect={setMembers}
                  currentMembers={members}
                  availableMembers={availableMembers}
                />
              )}
            </div>

            {/* Start Date Pill */}
            <div className="relative">
              <PillTooltip
                text="Set start date"
                show={activePicker !== "start"}
              >
                <button
                  type="button"
                  onClick={() =>
                    setActivePicker(activePicker === "start" ? null : "start")
                  }
                  className={cx(
                    PILL_CLASS,
                    activePicker === "start" && "bg-background-secondary-hover"
                  )}
                >
                  <RiCalendarEventLine className="size-3.5 shrink-0 text-foreground-icon-tertiary" />
                  <span className="tabular-nums">{startDate || "Start"}</span>
                </button>
              </PillTooltip>
              {activePicker === "start" && (
                <DatePicker
                  placeholder="Start date"
                  value={startDate}
                  onChange={setStartDate}
                  onClose={() => setActivePicker(null)}
                />
              )}
            </div>

            {/* Target Date Pill */}
            <div className="relative">
              <PillTooltip
                text="Set target date"
                show={activePicker !== "target"}
              >
                <button
                  type="button"
                  onClick={() =>
                    setActivePicker(activePicker === "target" ? null : "target")
                  }
                  className={cx(
                    PILL_CLASS,
                    activePicker === "target" && "bg-background-secondary-hover"
                  )}
                >
                  <RiCalendarCheckLine className="size-3.5 shrink-0 text-foreground-icon-tertiary" />
                  <span className="tabular-nums">{targetDate || "Target"}</span>
                </button>
              </PillTooltip>
              {activePicker === "target" && (
                <DatePicker
                  placeholder="Target date"
                  value={targetDate}
                  onChange={setTargetDate}
                  onClose={() => setActivePicker(null)}
                />
              )}
            </div>

            {/* Labels Pill */}
            <div className="relative">
              <PillTooltip
                text="Add project labels"
                show={activePicker !== "labels"}
              >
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
              </PillTooltip>
              {activePicker === "labels" && (
                <LabelPicker
                  selectedLabels={labels}
                  onChange={setLabels}
                  onClose={() => setActivePicker(null)}
                />
              )}
            </div>

            {/* Health Pill */}
            <div className="relative">
              <PillTooltip
                text="Set project health"
                show={activePicker !== "health"}
              >
                <button
                  type="button"
                  onClick={() =>
                    setActivePicker(activePicker === "health" ? null : "health")
                  }
                  className={cx(
                    PILL_CLASS,
                    activePicker === "health" && "bg-background-secondary-hover"
                  )}
                >
                  {getHealthIcon(health, "shrink-0")}
                  <span>{health}</span>
                </button>
              </PillTooltip>
              {activePicker === "health" && (
                <HealthPicker
                  value={health}
                  onChange={setHealth}
                  onClose={() => setActivePicker(null)}
                />
              )}
            </div>
          </div>

          {/* Description */}
          <textarea
            aria-label="Project description"
            placeholder="What are you building? Add context, goals, and key details here..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="min-h-[140px] w-full flex-1 resize-none border-none bg-transparent pt-1 text-body-2-regular text-text-primary outline-none placeholder:text-text-placeholder"
          />

          {/* Added Milestones */}
          {milestones.length > 0 && (
            <div className="flex flex-col gap-1.5 pt-2">
              <span className="text-caption-1-medium text-text-tertiary">
                Milestones ({milestones.length})
              </span>
              <div className="flex flex-col gap-1.5">
                {milestones.map((m, i) => (
                  <div
                    key={`${m.name}-${i}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border-button-default bg-background-secondary-default px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <RiFlag2Line className="size-4 shrink-0 text-foreground-icon-tertiary" />
                      <span className="truncate text-body-2-medium text-text-primary">
                        {m.name}
                      </span>
                      {m.date && (
                        <span className="shrink-0 text-caption-1-regular text-text-tertiary tabular-nums">
                          Target: {m.date}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveMilestone(i)}
                      aria-label={`Remove ${m.name}`}
                      className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-foreground-icon-tertiary transition-colors hover:bg-dropdown-item-hover-background hover:text-text-primary"
                    >
                      <RiCloseLine className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </form>
      </div>

      {/* Footer */}
      <div className="flex shrink-0 flex-col gap-3.5 border-t border-separator-border px-5 py-3.5">
        {/* Milestone Composer / Trigger Card */}
        {isCreatingMilestone ? (
          <div className="flex flex-col gap-3 rounded-2xl border border-border-button-default bg-background-secondary-default p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-caption-1-semibold text-text-primary">
                New milestone
              </span>
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setActivePicker(
                      activePicker === "milestoneTarget"
                        ? null
                        : "milestoneTarget"
                    )
                  }
                  className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg border border-border-button-default bg-background-primary-default px-2 text-caption-1-medium text-text-secondary transition-colors hover:bg-background-secondary-hover hover:text-text-primary"
                >
                  <RiCalendarEventLine className="size-3.5" />
                  <span className="tabular-nums">
                    {milestoneTargetDate || "Target date"}
                  </span>
                </button>
                {activePicker === "milestoneTarget" && (
                  <DatePicker
                    placement="top"
                    align="right"
                    placeholder="Target date"
                    value={milestoneTargetDate}
                    onChange={setMilestoneTargetDate}
                    onClose={() => setActivePicker(null)}
                  />
                )}
              </div>
            </div>

            <input
              autoFocus
              aria-label="Milestone name"
              placeholder="Milestone name"
              value={milestoneName}
              onChange={(e) => setMilestoneName(e.target.value)}
              className="w-full rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2 text-body-2-medium text-text-primary outline-none transition-colors placeholder:text-text-placeholder focus:border-border-focus-ring"
            />

            <textarea
              aria-label="Milestone details"
              placeholder="Add milestone details (optional)..."
              value={milestoneDesc}
              onChange={(e) => setMilestoneDesc(e.target.value)}
              className="h-16 w-full resize-none rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2 text-body-2-regular text-text-primary outline-none transition-colors placeholder:text-text-placeholder focus:border-border-focus-ring"
            />

            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                size="small"
                onClick={() => setIsCreatingMilestone(false)}
                className="rounded-lg"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="small"
                disabled={!milestoneName.trim()}
                onClick={handleAddMilestone}
                className="rounded-lg"
              >
                Add milestone
              </Button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsCreatingMilestone(true)}
            className="flex w-full cursor-pointer items-center justify-between rounded-2xl border border-border-button-default bg-background-secondary-default px-4 py-3 text-start transition-colors hover:bg-background-secondary-hover"
          >
            <div className="flex items-center gap-3">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-border-button-default bg-background-primary-default text-foreground-icon-secondary">
                <RiAddLine className="size-4" />
              </div>
              <div className="flex flex-col">
                <span className="text-body-2-medium text-text-primary">
                  Add milestone
                </span>
                <span className="text-caption-1-regular text-text-tertiary">
                  Break this project into trackable phases and target dates
                </span>
              </div>
            </div>
            <RiArrowRightLine className="size-4 shrink-0 text-foreground-icon-tertiary" />
          </button>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-separator-border pt-3.5">
          <Button
            type="button"
            variant="secondary"
            size="small"
            onClick={onClose}
            className="rounded-lg"
          >
            {hasDraftContent ? "Save draft" : "Cancel"}
          </Button>
          <Button
            type="submit"
            form="create-project-form"
            variant="primary"
            size="small"
            loading={submitting}
            disabled={submitting || !name.trim()}
            className="rounded-lg"
          >
            {submitting ? "Creating..." : "Create project"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
