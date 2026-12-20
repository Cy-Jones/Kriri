import { Fragment, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { parseSerializedTokens } from "../../lib/tokenInputs";
import { getTokenIcon } from "./TokenField";

/**
 * Renders text that may include serialized BoardUI `[@label](type:value)` tokens
 * as crisp inline chips inside chat bubbles and comment threads.
 */
export default function RichTokenText({
  content = "",
  interactive = true,
  className = "",
}) {
  const navigate = useNavigate();

  const segments = useMemo(() => parseSerializedTokens(content), [content]);

  if (!content) return null;

  return (
    <span className={className}>
      {segments.map((segment, index) => {
        if (typeof segment === "string") {
          return <Fragment key={index}>{segment}</Fragment>;
        }

        const Icon = getTokenIcon(segment.type);
        const isAccent = segment.type === "command" || segment.type === "filter";
        const isLinkable =
          interactive && (segment.type === "project" || segment.type === "task");

        const chipClasses = `mx-0.5 inline-flex max-w-full items-center gap-1 rounded-md px-1.5 py-0.5 align-baseline text-[0.92em] font-medium leading-tight whitespace-nowrap ${
          isAccent
            ? "bg-button-ghost-background text-button-ghost-foreground"
            : "bg-black/[0.06] dark:bg-white/[0.1] text-zinc-900 dark:text-zinc-100"
        } ${isLinkable ? "hover:opacity-85 cursor-pointer transition-opacity" : ""}`;

        if (isLinkable) {
          return (
            <button
              key={`${segment.type}-${segment.value}-${index}`}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (segment.type === "project") {
                  navigate(`/projects/${segment.value}`);
                } else if (segment.type === "task") {
                  navigate(`/tasks/${segment.value}`);
                }
              }}
              className={chipClasses}
              title={
                segment.type === "project"
                  ? `Open project: ${segment.label}`
                  : `Open issue #${segment.value}`
              }
            >
              <Icon className="size-3.5 shrink-0 opacity-80" aria-hidden="true" />
              <span className="truncate">{segment.label}</span>
            </button>
          );
        }

        return (
          <span
            key={`${segment.type}-${segment.value}-${index}`}
            className={chipClasses}
          >
            <Icon className="size-3.5 shrink-0 opacity-80" aria-hidden="true" />
            <span className="truncate">{segment.label}</span>
          </span>
        );
      })}
    </span>
  );
}
