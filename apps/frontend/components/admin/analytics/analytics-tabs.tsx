import { Tabs, TAB_VARIANTS } from "@/components/ui/tabs";
import { analyticsHref } from "@/lib/analytics-display";
import {
  ACTIVE_RANGE,
  ANALYTICS_TABS,
  ANALYTICS_TAB_LABELS,
  RANGE_TABS,
  type AnalyticsTab,
} from "@/lib/validation/analytics-options";
import { cn } from "@/lib/utils";

/**
 * The two tab rows every Analytics frame draws — Figma 12489:92514 and 92515.
 *
 * The SEGMENTED row is real navigation: the three frames are three states of
 * one page, so each is a `?tab=` URL that can be shared and restored, and the
 * page stays a server component. `Tabs` already does exactly this.
 *
 * The UNDERLINE row is not. Only "Last 7 days" is reachable — nothing behind
 * the others can filter, because no learner in the app carries a timestamp, and
 * there is NO Custom date picker anywhere in the Figma file (Cohorts got one at
 * 12489:92490; Analytics did not). Giving the other four an href would make
 * four focusable dead ends that silently change nothing, so they are rendered
 * as drawn and genuinely `disabled` — the same call the event calendar's Week
 * and Day tabs get, borrowing `TAB_VARIANTS` rather than using `Tabs`, which
 * renders a Link per item and models no disabled state.
 */
export function AnalyticsTabs({ active }: { active: AnalyticsTab }) {
  const underline = TAB_VARIANTS.underline;

  return (
    <div className="flex flex-col gap-6">
      <Tabs
        aria-label="Analytics view"
        active={active}
        variant="segmented"
        className="self-start"
        items={ANALYTICS_TABS.map((tab) => ({
          key: tab,
          label: ANALYTICS_TAB_LABELS[tab],
          href: analyticsHref(tab),
        }))}
      />

      <div role="group" aria-label="Date range" className={cn("flex", underline.nav)}>
        <div className={cn("flex", underline.list)}>
          {RANGE_TABS.map((range) =>
            range === ACTIVE_RANGE ? (
              <span
                key={range}
                aria-current="true"
                className={cn(
                  "text-base font-semibold",
                  underline.link,
                  underline.current,
                )}
              >
                {range}
              </span>
            ) : (
              <button
                key={range}
                type="button"
                disabled
                className={cn(
                  "text-base font-semibold cursor-not-allowed opacity-50",
                  underline.link,
                  underline.idle,
                )}
              >
                {range}
              </button>
            ),
          )}
        </div>
      </div>
    </div>
  );
}
