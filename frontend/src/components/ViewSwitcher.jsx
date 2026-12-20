import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { cx } from "@/utils/cx";

/**
 * Universal View Switcher backed by BoardUI's SegmentedControl.
 */
export default function ViewSwitcher({
  views,
  activeView,
  onViewChange,
  className = "",
  fullWidth = true,
  iconPosition = "left",
  size = "md",
}) {
  return (
    <SegmentedControl
      aria-label="View switcher"
      selectedKeys={[String(activeView)]}
      onSelectionChange={(keys) => {
        const next = Array.from(keys)[0];
        if (next != null && String(next) !== String(activeView)) {
          onViewChange?.(String(next));
        }
      }}
      className={cx(fullWidth ? "w-full flex" : "w-fit shrink-0", className)}
    >
      {views.map((tab) => (
        <SegmentedControlItem
          key={tab.value}
          id={String(tab.value)}
          className={cx(
            fullWidth ? "flex-1" : "shrink-0",
            "gap-1.5 whitespace-nowrap",
            size === "sm" && "px-2.5 py-1 text-caption-1-medium",
          )}
        >
          {iconPosition === "left" && tab.icon && (
            <span className="shrink-0" aria-hidden>
              {tab.icon}
            </span>
          )}
          {tab.mobileLabel ? (
            <>
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="sm:hidden">{tab.mobileLabel}</span>
            </>
          ) : (
            <span>{tab.label}</span>
          )}
          {iconPosition === "right" && tab.icon && (
            <span className="shrink-0" aria-hidden>
              {tab.icon}
            </span>
          )}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}
