import * as DropdownPrimitive from "@radix-ui/react-dropdown-menu";
import {
  MENU_DIVIDER_COMPACT,
  MENU_ITEM,
  MENU_ITEM_COMPACT,
  MENU_POPOVER_COMPACT,
  MENU_POPOVER_SURFACE,
} from "@/components/base/dropdown/menu-styles";
import { cx } from "@/utils/cx";
import { playUiSound } from "@/lib/sound";

export function ActionMenu({
  trigger,
  children,
  align = "end",
  side = "bottom",
  sideOffset = 6,
  className,
  onOpenChange,
}) {
  return (
    <DropdownPrimitive.Root
      onOpenChange={(open) => {
        if (open) playUiSound("open");
        onOpenChange?.(open);
      }}
    >
      <DropdownPrimitive.Trigger asChild>{trigger}</DropdownPrimitive.Trigger>
      <DropdownPrimitive.Portal>
        <DropdownPrimitive.Content
          align={align}
          side={side}
          sideOffset={sideOffset}
          style={{ transformOrigin: "var(--radix-dropdown-menu-content-transform-origin)" }}
          className={cx(
            MENU_POPOVER_SURFACE,
            MENU_POPOVER_COMPACT,
            "z-[120] min-w-[208px] overflow-hidden outline-none focus:outline-none focus-visible:outline-none flex flex-col gap-0.5",
            "data-[state=open]:animate-in data-[state=open]:fade-in data-[state=open]:zoom-in-[0.97] data-[state=open]:duration-150",
            "data-[state=closed]:animate-out data-[state=closed]:fade-out data-[state=closed]:zoom-out-[0.98] data-[state=closed]:duration-100",
            className,
          )}
        >
          {children}
        </DropdownPrimitive.Content>
      </DropdownPrimitive.Portal>
    </DropdownPrimitive.Root>
  );
}

export function ActionMenuItem({ children, onClick, destructive, disabled, className }) {
  return (
    <DropdownPrimitive.Item
      onSelect={(e) => {
        playUiSound(destructive ? "delete" : "tap");
        onClick?.(e);
      }}
      disabled={disabled}
      className={cx(
        MENU_ITEM,
        MENU_ITEM_COMPACT,
        "text-body-2-medium select-none",
        "data-[disabled]:opacity-45 data-[disabled]:pointer-events-none",
        destructive
          ? "text-rose-500 data-[highlighted]:text-rose-500 data-[highlighted]:bg-rose-500/10"
          : "text-text-primary data-[highlighted]:bg-dropdown-item-hover-background",
        className,
      )}
    >
      {children}
    </DropdownPrimitive.Item>
  );
}

export function ActionMenuSeparator({ className }) {
  return (
    <DropdownPrimitive.Separator
      className={cx("my-1 h-px shrink-0 bg-separator-border", MENU_DIVIDER_COMPACT, className)}
    />
  );
}
