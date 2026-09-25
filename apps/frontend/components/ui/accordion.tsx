import { ChevronDown } from "@/components/icons";
import { cn } from "@/lib/utils";

export interface AccordionItemProps {
  /** Everything on the closed row, left of the controls. */
  summary: React.ReactNode;
  /** Buttons that sit on the row but are not the expand control. */
  actions?: React.ReactNode;
  defaultOpen?: boolean;
  /**
   * Controlled mode. Uncontrolled `<details>` is right for the read-only
   * curriculum tab, but the wizard has to open a week the moment it is added,
   * which only the parent knows about. Pass both or neither.
   */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  children: React.ReactNode;
}

/**
 * One collapsible week of the curriculum (Figma 12489:87994).
 *
 * Built on `<details>`/`<summary>`, so open/close, keyboard operation and the
 * expanded state announcement all come from the platform and the component
 * stays a server component. The chevron is rotated off `group-open`.
 *
 * `actions` renders inside the summary but outside the click target's text, so
 * the row's own buttons ("Add items", the kebab) do not toggle the panel — a
 * `<button>` inside `<summary>` swallows the toggle click by itself.
 */
export function AccordionItem({
  summary,
  actions,
  defaultOpen = false,
  open,
  onOpenChange,
  className,
  children,
}: AccordionItemProps) {
  const controlled = open !== undefined;
  return (
    <details
      open={controlled ? open : defaultOpen}
      // `toggle` fires after the browser has already flipped the element, so a
      // controlled parent is told rather than asked; React then re-renders it
      // back if it disagrees.
      onToggle={
        controlled
          ? (event) => onOpenChange?.((event.currentTarget as HTMLDetailsElement).open)
          : undefined
      }
      className={cn("group rounded-lg border border-gray-200 bg-white", className)}
    >
      <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <div className="flex min-w-0 flex-1 items-center gap-3">{summary}</div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
        <ChevronDown className="size-5 shrink-0 text-gray-400 transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-gray-200">{children}</div>
    </details>
  );
}
