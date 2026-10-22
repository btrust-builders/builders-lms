import Link from "next/link";
import { logout } from "@/app/actions/auth";
import { Logo, LogoMark } from "@/components/brand/logo";
import { HelpCircle, LogOut, Settings01, type IconProps } from "@/components/icons";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Tooltip } from "@/components/ui/tooltip";
import { adminDisplayRole } from "@/lib/admin-display";
import { cn } from "@/lib/utils";

/**
 * The signed-in app's sidebar — Figma "LMS Navigation" (component 11990:33010),
 * instanced on every admin frame as 12489:71504 and on every faculty frame as
 * 13728:147420. The two roles draw the same component with a different item
 * list, so the list is a prop and everything else lives here.
 *
 * 265px on a #171717 field. Items are 20px icons with a 14px label; the active
 * one fills Brand/Secondary/800. Labelled groups, then a pinned footer of
 * Support / Settings / Logout above the signed-in account.
 *
 * An entry without an `href` is rendered exactly as drawn but as a plain span —
 * the design shows the finished product, and linking an unbuilt page would only
 * produce a 404. `NavEntry.href` is optional precisely so adding a page later is
 * a one-line change in the caller's list.
 *
 * Below `xl` (1280px) it collapses to an 80px rail of icons — our call, not a
 * drawn state: the design is 1440 wide, and on a smaller laptop 265px of
 * sidebar squeezes the 1111px content column the frames are built on. Labels
 * and group headings go `sr-only` rather than away, so every item keeps its
 * accessible name. Sighted users get the name back two ways, because a native
 * `title` shows on neither touch nor keyboard focus:
 * - mouse and keyboard: a `Tooltip` on hover and on focus — top layer, so the
 *   nav's `overflow-y-auto` cannot clip it;
 * - any touch screen (`any-pointer: coarse`), where nothing hovers: a caption
 *   under each icon, like a mobile tab bar.
 */
export interface NavEntry {
  label: string;
  icon: React.ComponentType<IconProps>;
  href?: string;
  /**
   * How `href` decides the active state. Sections default to `prefix` so they
   * stay lit on their own sub-routes; `exact` is for an href that is a prefix of
   * its siblings, which is only ever the section root.
   */
  match?: "exact" | "prefix";
  /** Drawn at the item's right edge. */
  badge?: React.ReactNode;
}

export interface NavGroup {
  heading: string;
  items: NavEntry[];
}

/** The "Upcoming" marker. A label, so it has nothing to say in the rail. */
export const UPCOMING = (
  <Badge tone="dark" className="hidden shrink-0 xl:inline-flex">
    Upcoming
  </Badge>
);

/**
 * A count beside a nav item — the Notices & Events "5". In the rail it is pinned
 * to the icon's corner; inline beside the label at `xl`.
 */
export function NavCount({ children }: { children: React.ReactNode }) {
  return (
    <Badge tone="gray" className="absolute top-0 right-0.5 shrink-0 xl:static">
      {children}
    </Badge>
  );
}

// The touch rail's captions need the width: its item and container padding
// drop to 4px, leaving ~70px for a 10px caption.
const ITEM_BASE =
  "relative flex w-full items-center gap-2 rounded-md px-3 py-2 text-left any-pointer-coarse:max-xl:px-1";

/**
 * When the rail's labels are hidden, which is when its tooltips should show:
 * below `xl`, and on no device with a touch screen, where the captions show
 * instead. `any-pointer`, not `pointer`: a touchscreen laptop's PRIMARY
 * pointer is its trackpad, so `pointer: coarse` would leave a finger with
 * neither captions nor tooltips. The `xl` breakpoint is 80rem.
 */
const RAIL_TOOLTIP_MEDIA = "(width < 80rem) and (not (any-pointer: coarse))";

/**
 * A section stays lit on its own sub-routes — `/admin/pathways/[id]` must keep
 * Pathways highlighted — so `prefix` is the default. A section root opts out,
 * since `/admin` prefixes every other admin route and would otherwise never go
 * dark.
 */
function isActive(entry: NavEntry, pathname: string) {
  const { href, match = "prefix" } = entry;
  if (!href) return false;
  if (match === "exact") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Icon and label: centred icon-only in the rail, or icon over a caption on a
 * touch screen. The caption wraps rather than clamps, and is sized in rem, so
 * neither a larger browser font nor a text-spacing override clips it (WCAG
 * 1.4.4, 1.4.12) — the rail scrolls. The label is wrapped rather than given
 * `truncate` directly: `not-sr-only` and `truncate` both set overflow and
 * white-space, and which wins would come down to CSS order.
 *
 * Every caption class is `any-pointer-coarse:max-xl:`, so none can collide with
 * an `xl:` class whatever order the CSS lands in — at `xl` they simply do not
 * apply.
 */
function ItemLabel({ icon: Icon, label }: { icon: NavEntry["icon"]; label: string }) {
  return (
    <span className="flex min-w-0 flex-1 items-center justify-center gap-3 xl:justify-start any-pointer-coarse:max-xl:flex-col any-pointer-coarse:max-xl:gap-1">
      <Icon />
      <span className="sr-only xl:not-sr-only xl:min-w-0 any-pointer-coarse:max-xl:not-sr-only any-pointer-coarse:max-xl:w-full">
        <span className="block truncate text-sm any-pointer-coarse:max-xl:text-center any-pointer-coarse:max-xl:text-[0.625rem] any-pointer-coarse:max-xl:leading-tight any-pointer-coarse:max-xl:break-words any-pointer-coarse:max-xl:whitespace-normal">
          {label}
        </span>
      </span>
    </span>
  );
}

function NavItem({ entry, active }: { entry: NavEntry; active: boolean }) {
  const { label, icon: Icon, href, badge } = entry;

  const body = (
    <>
      <ItemLabel icon={Icon} label={label} />
      {badge}
    </>
  );

  if (!href) {
    return (
      // Not a link and not focusable: there is no page to reach yet, so a tab
      // stop here would be a dead end for a keyboard user. Rendered at full
      // strength rather than dimmed, because the design draws these items as
      // ordinary nav entries and dimming them would invent a disabled state
      // that no frame specifies.
      <Tooltip label={label} media={RAIL_TOOLTIP_MEDIA}>
        <span className={cn(ITEM_BASE, "text-gray-100")} aria-disabled="true">
          {body}
        </span>
      </Tooltip>
    );
  }

  return (
    <Tooltip label={label} media={RAIL_TOOLTIP_MEDIA}>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          ITEM_BASE,
          "transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
          active ? "bg-secondary-800 text-white" : "text-gray-100 hover:bg-white/5",
        )}
      >
        {body}
      </Link>
    </Tooltip>
  );
}

export interface AppSidebarProps {
  /** The nav landmark's accessible name — "Admin", "Faculty". */
  label: string;
  groups: readonly NavGroup[];
  /** Pathname of the current page, for the active state. */
  pathname: string;
  /** The signed-in account; the role line under the name is derived here. */
  user: { name: string; roles: readonly string[] };
}

export function AppSidebar({ label, groups, pathname, user }: AppSidebarProps) {
  const role = adminDisplayRole(user.roles);
  return (
    /* `overflow-y-auto` because AppFrame caps this at viewport height: on a
       short window the groups, the footer links and the account block
       together exceed it, and Logout would otherwise be unreachable. */
    <nav
      aria-label={label}
      className="flex w-20 shrink-0 flex-col justify-between overflow-y-auto border-r border-primary-950 bg-primary-800 xl:w-[265px]"
    >
      <div className="flex flex-col gap-6 pt-8">
        <div className="flex justify-center px-4 xl:justify-start">
          <Logo tone="light" className="hidden xl:block" />
          <LogoMark className="xl:hidden" />
        </div>
        <div className="flex flex-col gap-6 px-4 any-pointer-coarse:max-xl:px-1">
          {groups.map((group) => (
            <div key={group.heading} className="flex flex-col gap-2">
              <h2 className="sr-only text-xs text-gray-300 xl:not-sr-only">{group.heading}</h2>
              {group.items.map((entry) => (
                <NavItem key={entry.label} entry={entry} active={isActive(entry, pathname)} />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-6 px-4 pb-8 any-pointer-coarse:max-xl:px-1">
        <div className="flex flex-col gap-1">
          <NavItem entry={{ label: "Support", icon: HelpCircle }} active={false} />
          <NavItem entry={{ label: "Settings", icon: Settings01 }} active={false} />
          <form action={logout}>
            <Tooltip label="Logout" media={RAIL_TOOLTIP_MEDIA}>
              <button
                type="submit"
                className={cn(
                  ITEM_BASE,
                  "text-gray-100 transition-colors hover:bg-white/5",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
                )}
              >
                <ItemLabel icon={LogOut} label="Logout" />
              </button>
            </Tooltip>
          </form>
        </div>

        {/* The name and role stay in the accessibility tree in the rail —
            `sr-only`, not `hidden` — since the avatar is `aria-hidden` and the
            block would otherwise have no text at all. Hover-only tooltip: the
            block is not focusable, and should not be made so for a tooltip. */}
        <div className="border-t border-gray-600 pt-6">
          <Tooltip label={`${user.name} · ${role}`} media={RAIL_TOOLTIP_MEDIA}>
            <div className="flex items-center justify-center gap-3 xl:justify-start xl:pl-2">
              <Avatar name={user.name} />
              <div className="sr-only min-w-0 xl:not-sr-only">
                <p className="truncate text-sm font-semibold text-gray-100">{user.name}</p>
                <p className="truncate text-sm text-gray-300">{role}</p>
              </div>
            </div>
          </Tooltip>
        </div>
      </div>
    </nav>
  );
}
