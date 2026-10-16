import type { ComponentType } from "react";
import {
  BellRinging04,
  Github,
  Hash02,
  PresentationChart02,
  TrendUp01,
  VideoRecorder24,
  type IconProps,
} from "@/components/icons";
import { cn } from "@/lib/utils";
import { CONTAINER } from "./container";

type Feature = {
  icon: ComponentType<IconProps>;
  title: string;
  body: string;
  /** `TrendUp01` is a 16-grid icon; the rest sit on the 24 grid. */
  grid?: 16 | 24;
};

const FEATURES: readonly Feature[] = [
  {
    icon: Hash02,
    title: "Your personalized dashboard",
    body: "Log in and see exactly where you are. Your assigned pathway, current week, upcoming sessions, and much more",
  },
  {
    icon: PresentationChart02,
    title: "Weekly curriculum delivery",
    body: "Materials, discussion prompts, assignments, and exercises are delivered week by week in your pathway.",
  },
  {
    icon: BellRinging04,
    title: "Submission and feedback",
    body: "Submit written work, technical exercises, code links, and GitHub repositories directly on the platform.",
  },
  {
    icon: Github,
    title: "GitHub integration",
    body: "Link your GitHub account to track your open pull requests and merged contributions. Getting direct access to monitor you work.",
  },
  {
    icon: VideoRecorder24,
    title: "Live sessions and cohort tools",
    body: "Live cohort participants access session links, breakout group assignments, and cohort announcements from their study page.",
  },
  {
    icon: TrendUp01,
    title: "Progress tracking",
    body: "A progress tracker follows you through every week of your pathway. See what is complete, what is pending, and what is coming.",
    grid: 16,
  },
];

/*
 * Figma strokes the icons 2.32px at 20px (390/834) and 3px at 36px (1440),
 * so the stroke is heavier relative to the glyph on the small sizes. CSS
 * `stroke-width` beats the `strokeWidth` attribute and is in viewBox units,
 * hence one pair of values per grid.
 */
const ICON_STROKE = {
  24: "stroke-[2.78] xl:stroke-2",
  16: "stroke-[1.85] xl:stroke-[1.33]",
} as const;

/**
 * "Everything you need…" — the heading, the six-feature grid and the admin
 * dashboard screenshot (Figma "Inside the platform": 13563:151645 at 1440,
 * 13615:3426 at 834, 13624:4926 at 390; dark 13553:145713).
 *
 * The solid background is load-bearing: the hero's ring backdrop runs past
 * the hero and would otherwise show through the top of this section.
 *
 * DESIGN DEVIATION: Figma's "Component 2" has carousel dots under the
 * screenshot; there is one image, so the dots are left out (product decision).
 */
export function Features() {
  return (
    <section
      aria-labelledby="features-heading"
      className="bg-white py-[52px] md:py-[72px] xl:py-[104px] dark:bg-primary-900"
    >
      <div className={CONTAINER}>
        <div className="text-center">
          <h2
            id="features-heading"
            className="mx-auto font-display text-display-xs font-medium text-gray-900 md:text-display-md xl:max-w-[903px] xl:text-display-lg xl:font-normal dark:text-gray-100"
          >
            Everything you need to learn, submit, and progress. In one workspace.
          </h2>
          <p className="mx-auto mt-2 text-base text-gray-500 xl:max-w-[742px] dark:text-gray-300">
            You don&apos;t apply directly to the Open Source Fellowship. We invite strongest
            contributors from our live cohort pathways each year, based on six factors
          </p>
        </div>

        <ul className="mt-6 grid gap-6 md:mt-8 md:grid-cols-2 md:gap-x-4 xl:mt-20 xl:grid-cols-3 xl:gap-6">
          {FEATURES.map(({ icon: FeatureIcon, title, body, grid = 24 }) => (
            <li
              key={title}
              // Dividers sit after every column but the last: the 1st of 2 at
              // md, the 1st and 2nd of 3 at xl.
              className="flex flex-col gap-3 border-gray-300 p-[18.5px] md:max-xl:odd:border-r xl:gap-4 xl:p-6 xl:not-nth-[3n]:border-r dark:border-gray-500"
            >
              <FeatureIcon className={cn("size-5 text-secondary-500 xl:size-9 dark:text-white", ICON_STROKE[grid])} />
              <h3 className="text-lg font-medium text-gray-900 xl:font-display xl:text-display-xs xl:font-medium dark:text-gray-100">
                {title}
              </h3>
              <p className="text-sm text-gray-500 md:text-base dark:text-gray-300">{body}</p>
            </li>
          ))}
        </ul>

        <div className="mt-6 aspect-[816/508] overflow-hidden rounded-[5px] border-[0.5px] border-gray-200 shadow-lg md:mt-8 md:rounded-lg xl:mt-14 xl:rounded-2xl xl:border">
          {/* The export is the whole dashboard page; the frame shows its top. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/landing/features-dashboard.webp"
            alt="The Btrust Builders admin dashboard: totals for learners, cohorts and pathways, completion and dropout figures, students by pathway, and the latest notices."
            width={1232}
            height={1347}
            loading="lazy"
            decoding="async"
            className="size-full object-cover object-top"
          />
        </div>
      </div>
    </section>
  );
}
