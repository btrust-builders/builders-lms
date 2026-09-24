import { cn } from "@/lib/utils";

/**
 * Untitled UI icons, lifted verbatim from the Figma payload for
 * "Onboarding and Authentication" (12489:70667) and normalised to a 24x24
 * viewBox so `size-*` renders every icon at a consistent stroke weight.
 *
 * They stroke with `currentColor` rather than the hardcoded hex Figma exports,
 * so hover/disabled/error states inherit from the parent.
 */
export type IconProps = React.SVGProps<SVGSVGElement>;

function Icon({ className, children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={cn("size-6 shrink-0", className)}
      {...props}
    >
      {children}
    </svg>
  );
}

export function Eye(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M2.42 12.71a1.6 1.6 0 0 1-.24-.49 1.2 1.2 0 0 1 0-.45c.04-.16.11-.27.24-.48C3.55 9.5 6.9 5 12 5s8.46 4.5 9.58 6.29c.14.21.2.32.25.48a1.2 1.2 0 0 1 0 .45c-.04.17-.11.28-.25.49C20.46 14.5 17.1 19 12 19s-8.45-4.5-9.58-6.29Z" />
      <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
    </Icon>
  );
}

export function EyeOff(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M14.12 14.12a3 3 0 1 1-4.24-4.24M1 1l22 22M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94l11.88 11.88Z" />
    </Icon>
  );
}

export function Square(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M7.8 21h8.4c1.68 0 2.52 0 3.16-.33a3 3 0 0 0 1.31-1.31c.33-.64.33-1.48.33-3.16V7.8c0-1.68 0-2.52-.33-3.16a3 3 0 0 0-1.31-1.31C18.72 3 17.88 3 16.2 3H7.8c-1.68 0-2.52 0-3.16.33a3 3 0 0 0-1.31 1.31C3 5.28 3 6.12 3 7.8v8.4c0 1.68 0 2.52.33 3.16a3 3 0 0 0 1.31 1.31c.64.33 1.48.33 3.16.33Z" />
    </Icon>
  );
}

export function CheckSquare(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M7.5 12l3 3 6-6M7.8 21h8.4c1.68 0 2.52 0 3.16-.33a3 3 0 0 0 1.31-1.31c.33-.64.33-1.48.33-3.16V7.8c0-1.68 0-2.52-.33-3.16a3 3 0 0 0-1.31-1.31C18.72 3 17.88 3 16.2 3H7.8c-1.68 0-2.52 0-3.16.33a3 3 0 0 0-1.31 1.31C3 5.28 3 6.12 3 7.8v8.4c0 1.68 0 2.52.33 3.16a3 3 0 0 0 1.31 1.31c.64.33 1.48.33 3.16.33Z" />
    </Icon>
  );
}

export function Edit02(props: IconProps) {
  // Figma exports this one on a 21.33 grid; translate to centre it in 24.
  return (
    <Icon {...props}>
      <g transform="translate(1.336 1.336)">
        <path d="M16.5 8.828 12.5 4.828M1 20.328l3.384-.376c.414-.046.62-.069.814-.131.171-.056.334-.134.485-.233.169-.112.316-.26.61-.554L19.5 5.828a2.828 2.828 0 1 0-4-4L2.294 15.035c-.295.294-.442.441-.554.61a2 2 0 0 0-.233.485c-.062.194-.085.4-.131.814L1 20.328Z" />
      </g>
    </Icon>
  );
}

export function ChevronDown(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m6 9 6 6 6-6" />
    </Icon>
  );
}

export function ArrowLeft(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M19 12H5m0 0 7 7m-7-7 7-7" />
    </Icon>
  );
}

export function Globe(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10Z" />
      <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z" />
    </Icon>
  );
}
