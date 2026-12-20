import * as DropdownPrimitive from "@radix-ui/react-dropdown-menu";

export function ActionMenu({ trigger, children, align = "end" }) {
  return (
    <DropdownPrimitive.Root>
      <DropdownPrimitive.Trigger asChild>{trigger}</DropdownPrimitive.Trigger>
      <DropdownPrimitive.Portal>
        <DropdownPrimitive.Content
          align={align}
          sideOffset={5}
          style={{ transformOrigin: "var(--radix-dropdown-menu-content-transform-origin)" }}
          className="z-50 min-w-[200px] overflow-hidden rounded-xl border border-black/10 dark:border-white/[0.05] bg-white dark:bg-[#1a1b1e] p-1.5 shadow-2xl origin-[var(--radix-dropdown-menu-content-transform-origin)] animate-in fade-in zoom-in-[0.97] duration-[250ms] ease-[cubic-bezier(0.22,1,0.36,1)] data-[state=closed]:animate-out data-[state=closed]:fade-out data-[state=closed]:zoom-out-[0.99] data-[state=closed]:duration-[150ms] outline-none"
        >
          {children}
        </DropdownPrimitive.Content>
      </DropdownPrimitive.Portal>
    </DropdownPrimitive.Root>
  );
}

export function ActionMenuItem({ children, onClick, destructive }) {
  return (
    <DropdownPrimitive.Item
      onSelect={onClick}
      className={`relative flex cursor-pointer select-none items-center rounded-lg px-2.5 py-1.5 text-[13px] font-medium outline-none transition-colors data-[highlighted]:bg-black/5 dark:data-[highlighted]:bg-white/[0.04] ${
        destructive
          ? "text-red-500 data-[highlighted]:text-red-500 data-[highlighted]:bg-red-500/10"
          : "text-zinc-900 dark:text-[#e8e8e8]"
      }`}
    >
      {children}
    </DropdownPrimitive.Item>
  );
}

export function ActionMenuSeparator() {
  return (
    <DropdownPrimitive.Separator className="my-1.5 h-px bg-black/10 dark:bg-white/[0.05]" />
  );
}
