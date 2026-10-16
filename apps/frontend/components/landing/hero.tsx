import { APPLY_HREF, LOGIN_HREF } from "@/lib/landing-links";
import { cn } from "@/lib/utils";
import { CONTAINER } from "./container";
import { PillLink } from "./pill-link";

/*
 * The screenshot cluster is laid out on Figma's 1223 x 414.76 frame (1440,
 * 13550:142399) in percentages, so one composition scales from the 834 frame
 * (696px wide) up to 1440. Each side shot's position is its rotated bounding
 * box (531.3 x 405.5) converted to the unrotated 471.4 x 293.5 image centred
 * in it, so a plain CSS rotation about the centre lands it in the same place.
 * The images are tall page captures that Figma crops to the top; object-cover
 * with object-top on the fixed-aspect box keeps that crop.
 */
const SIDE_SHOT =
  "absolute top-[9.4%] aspect-[471.4/293.47] w-[38.545%] rounded-[3.93px] object-cover object-top shadow-[0_42.68px_85.36px_rgba(0,0,0,0.14)] xl:rounded-[6.9px] xl:shadow-[0_75px_150px_rgba(0,0,0,0.14)]";

/** The dark-only fades over the ring art, xl only like the rings. */
const FADE =
  "pointer-events-none absolute inset-x-0 hidden h-[349px] from-primary-950/0 to-primary-950 xl:dark:block";

/** 1x1 transparent GIF: what the dashboard shot loads below md, where it is hidden. */
const BLANK_GIF = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

/**
 * The landing hero (Figma 1440 13563:151480 / dark 13553:144877, 834
 * 13608:2999, 390 13624:4672): the page's h1, lead, Apply / Log In, and the
 * product-screenshot cluster that the section's bottom edge cuts off. The 390
 * frame hides the cluster, so it is md and up.
 *
 * Top padding is measured from the nav's bottom edge (72 / 80 / 92px tall).
 */
export function Hero() {
  return (
    <section aria-labelledby="hero-heading">
      {/*
       * The top fade is placed in Figma's frame coordinates against the
       * page's `relative` wrapper — the section is deliberately not
       * positioned — because it starts above the nav. `-z-5` keeps it over
       * the rings (`-z-10`) and under the nav.
       */}
      <div
        aria-hidden="true"
        className={cn(FADE, "-top-[101px] -z-5 bg-linear-to-t/srgb")}
      />

      <div
        className={cn(
          CONTAINER,
          "flex flex-col items-center gap-4 py-[134px] text-center md:pt-20 md:pb-0 xl:pt-[104px]",
        )}
      >
        <h1
          id="hero-heading"
          className="font-display text-display-md font-medium text-gray-900 md:max-w-[562px] md:text-display-lg xl:max-w-[816px] xl:text-display-2xl dark:text-gray-25"
        >
          Your Bitcoin Builder workspace is here.
        </h1>
        <p className="max-w-[563px] text-base text-gray-600 xl:text-lg dark:text-gray-300 xl:dark:text-gray-100">
          Track your progress, submit your work, connect with your cohort, and move through the
          Btrust Builders program, all in one place.
        </p>
        {/* Below md the two pills share the row; they wrap rather than overflow under ~340px. */}
        <div className="flex w-full flex-wrap justify-center gap-2 md:w-auto md:dark:gap-4">
          <PillLink href={APPLY_HREF} tone="solid" className="flex-1 md:flex-none">
            Apply now
          </PillLink>
          <PillLink href={LOGIN_HREF} tone="outline" className="flex-1 md:flex-none">
            Log In
          </PillLink>
        </div>
      </div>

      {/*
       * Clips at the section's bottom edge: the window shows the top 108px of
       * the 834 cluster and 280px of the 1440 one, and everything below is cut.
       */}
      <div className="relative hidden overflow-hidden pt-[117px] md:block xl:pt-[104px]">
        <div
          aria-hidden="true"
          className={cn(FADE, "bottom-0 bg-linear-to-b/srgb")}
        />
        <div className={CONTAINER}>
          <div className="relative mx-auto aspect-[696/108] w-[96.4%] max-w-[1223px] xl:aspect-[1223/280] xl:w-full">
            <div className="absolute inset-x-0 top-0 aspect-[1223/414.76]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/landing/hero-screen-right.webp"
                alt=""
                width={960}
                height={1050}
                loading="lazy"
                decoding="async"
                className={cn(SIDE_SHOT, "left-[59.415%] rotate-15")}
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/landing/hero-screen-left.webp"
                alt=""
                width={960}
                height={1475}
                loading="lazy"
                decoding="async"
                className={cn(SIDE_SHOT, "left-[2.449%] -rotate-15")}
              />
              {/*
               * Eager and high priority, as the largest above-the-fold image
               * from md up. The <source> keeps phones, where the cluster is
               * hidden, from downloading it: an eager image downloads even
               * when it is display:none.
               */}
              <picture>
                <source media="(min-width: 48rem)" srcSet="/landing/hero-dashboard.webp" />
                <img
                  src={BLANK_GIF}
                  alt="The Btrust Builders learner dashboard: this week's lesson, a live session and the readings list"
                  width={1600}
                  height={2459}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  className="absolute top-[-8.68%] left-1/2 aspect-[791/492] w-[64.677%] -translate-x-1/2 rounded-[4.55px] object-cover object-top shadow-[0_19.35px_22.7px_6.83px_rgba(0,0,0,0.14)] xl:rounded-lg xl:shadow-[0_34px_64px_12px_rgba(0,0,0,0.14)]"
                />
              </picture>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
