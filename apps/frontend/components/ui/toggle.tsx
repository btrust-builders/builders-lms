import { cn } from "@/lib/utils";

export interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Visible text beside the switch, e.g. "Published". */
  label: string;
  disabled?: boolean;
  /**
   * The bordered pill suits a one-word label like "Published". The wizard's
   * curriculum step labels its switch with a whole sentence, which as a pill
   * would be a bordered box most of a column wide, so that one opts out and
   * lets the switch sit at the end of the row instead.
   */
  bordered?: boolean;
}

/**
 * The Published / Unpublished switch in the pathway detail header
 * (Figma 12489:80605).
 *
 * A real checkbox under a drawn track, so it is keyboard operable and announced
 * as a switch without reimplementing any of that.
 */
export function Toggle({
  checked,
  onChange,
  label,
  disabled = false,
  bordered = true,
}: ToggleProps) {
  return (
    <label
      className={cn(
        "flex items-center gap-2",
        bordered
          ? "inline-flex rounded-lg border border-gray-300 bg-white px-3 py-2 shadow-xs"
          : "w-full justify-between",
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
      )}
    >
      <span className="text-sm font-medium text-gray-700">{label}</span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={cn(
          "relative h-5 w-9 shrink-0 rounded-full transition-colors",
          "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-secondary-500",
          checked ? "bg-secondary-500" : "bg-gray-300",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 size-4 rounded-full bg-white transition-all",
            checked ? "left-[18px]" : "left-0.5",
          )}
        />
      </span>
    </label>
  );
}
