import { APPLY_HREF } from "@/lib/landing-links";
import { cn } from "@/lib/utils";
import { CONTAINER } from "./container";
import { PillLink } from "./pill-link";

interface Track {
  /** `live` sits straight on the blue card; `self` is the near-white inset. */
  id: keyof typeof TONE;
  chip: string;
  title: string;
  lead: string;
  bullets: string[];
  closing: string;
  cta: string;
}

const TRACKS: Track[] = [
  {
    id: "live",
    chip: "Limited Seats",
    title: "Live Cohort",
    lead: "For developers who thrive with structure, accountability, and peer engagement.",
    bullets: [
      "Capped at 100 learners per cohort",
      "Weekly live sessions with faculty",
      "Breakout group assignments and homegroup discussions",
      "Active progress tracking and direct faculty feedback",
      "Hands-on technical exercises for advanced pathways",
      "Strong signal for Open Source Fellowship selection",
    ],
    closing:
      "Best for developers who are ready to commit to a weekly schedule and want the highest-touch experience the program offers.",
    cta: "Join Live Cohort",
  },
  {
    id: "self",
    chip: "Always Open",
    title: "Self-Paced",
    lead: "For developers who need flexibility without sacrificing progress.",
    bullets: [
      "Full access to all pathway materials from day one",
      "Clear weekly pacing guide to stay on track",
      "Dedicated self-paced community channel",
      "Scheduled check-ins to maintain momentum",
      "Office hours and open sessions with faculty",
      "A clear roadmap showing what is needed to move into a live cohort",
    ],
    closing:
      "Best for developers who want to move at their own speed while staying connected to the Builders community.",
    cta: "Start self-paced track",
  },
];

// Both panels keep their light colours in dark mode — only the section
// around the blue card changes. Figma keeps Self-Paced's button black in dark
// mode too (13553:146286), hence `ink` rather than `solid`.
const TONE = {
  live: {
    // Figma 390 gives the blue panel 8px on the right, not 16.
    panel: "max-md:pr-2",
    chip: "bg-white text-gray-500",
    title: "text-white",
    body: "text-white",
    divider: "border-secondary-400",
    dot: "bg-white",
    pill: "light",
  },
  self: {
    panel: "rounded-2xl border border-gray-300 bg-gray-50",
    chip: "bg-secondary-500 text-white",
    title: "text-gray-900",
    body: "text-gray-500",
    divider: "border-gray-200",
    dot: "bg-secondary-500",
    pill: "ink",
  },
} as const;

function TrackPanel({ track }: { track: Track }) {
  const tone = TONE[track.id];
  const titleId = `track-${track.id}-title`;
  return (
    <article
      aria-labelledby={titleId}
      className={cn(
        "flex min-w-0 flex-col items-start justify-between gap-16 px-4 py-6 md:gap-8 md:p-6 xl:flex-1 xl:gap-16",
        tone.panel,
      )}
    >
      <div className="flex w-full flex-col gap-6">
        <div className="flex flex-col items-start gap-4">
          <p
            className={cn(
              "rounded-full border border-gray-200 px-4 py-2 text-sm font-semibold md:text-base",
              tone.chip,
            )}
          >
            {track.chip}
          </p>
          <div className="flex flex-col gap-2">
            <h3
              id={titleId}
              className={cn("font-display text-display-xs md:text-display-md", tone.title)}
            >
              {track.title}
            </h3>
            <p className={cn("text-sm md:text-base", tone.body)}>{track.lead}</p>
          </div>
        </div>
        <ul className="flex flex-col gap-4">
          {track.bullets.map((bullet) => (
            <li
              key={bullet}
              className={cn("flex gap-2 border-b pb-4 text-base", tone.divider, tone.body)}
            >
              {/* Figma's 12×18 frame with the dot at its foot, which centres
                  it on the first 24px line. */}
              <span
                aria-hidden="true"
                className={cn("mt-1.5 size-3 shrink-0 rounded-full", tone.dot)}
              />
              <span className="min-w-0 flex-1">{bullet}</span>
            </li>
          ))}
        </ul>
        <p className={cn("text-base", tone.body)}>{track.closing}</p>
      </div>
      <PillLink href={APPLY_HREF} tone={tone.pill} className="w-full md:w-auto">
        {track.cta}
      </PillLink>
    </article>
  );
}

/**
 * The two-track comparison (Figma "Inside the platform" 13563:151836, dark
 * 13553:146208; Tab 13624:3022; Mobile 13635:3297). The panels stack until
 * xl, where they sit side by side.
 */
export function Tracks() {
  return (
    <section
      aria-labelledby="tracks-heading"
      className="py-[52px] md:py-[72px] xl:py-[104px]"
    >
      <div className={cn(CONTAINER, "flex flex-col gap-8 xl:gap-6")}>
        <div className="flex flex-col items-center gap-4 text-center">
          <h2
            id="tracks-heading"
            className="max-w-[894px] font-display text-display-xs font-medium text-gray-900 md:text-display-md xl:text-display-lg xl:font-normal dark:text-gray-100"
          >
            Live cohort or self-paced. You choose how you engage. The path forward is the
            same.
          </h2>
          <p className="max-w-[742px] text-base text-gray-500 dark:text-gray-300">
            Tailor your learning commitment to your personal availability. Both tracks share
            the same rigorous open-source standard.
          </p>
        </div>
        <div className="flex flex-col gap-6 rounded-2xl bg-secondary-500 p-6 xl:flex-row">
          {TRACKS.map((track) => (
            <TrackPanel key={track.id} track={track} />
          ))}
        </div>
      </div>
    </section>
  );
}
