import { APPLY_HREF, LOGIN_HREF } from "@/lib/landing-links";
import { CONTAINER } from "./container";
import { PillLink } from "./pill-link";
import { RingBackdrop } from "./ring-backdrop";

/**
 * The closing call to action (Figma 13563:151937, 834 13624:3418, 390
 * 13635:3459; dark 13552:144572): a gradient card on a gray band, with the
 * learner dashboard peeking up from the card's bottom edge from md up.
 */
export function CtaBand() {
  return (
    <section
      aria-labelledby="cta-heading"
      className="relative isolate bg-gray-100 py-[52px] md:py-[72px] xl:py-[104px] dark:bg-primary-700"
    >
      <RingBackdrop variant="cta" className="-z-10" />
      <div className={CONTAINER}>
        {/* Figma's angle steepens with the card's aspect ratio: 93° at 390, 95° at 834, 98° at 1440. */}
        <div className="flex flex-col items-center overflow-hidden rounded-2xl border border-gray-300 bg-linear-93/srgb from-secondary-500 to-[#18213a] px-4 py-10 text-center text-white md:h-[484px] md:bg-linear-95/srgb md:py-8 xl:bg-linear-98/srgb">
          <div className="flex w-full flex-col items-center gap-8 md:max-w-[602px] xl:max-w-[638px]">
            <div className="flex flex-col gap-4">
              <h2
                id="cta-heading"
                className="font-display text-display-xs font-medium md:text-display-md xl:text-display-lg xl:font-normal"
              >
                Ready to build?
              </h2>
              <p className="text-sm md:text-base">
                No cost to join. Open to developers across Africa and for all skill levels.
                Applications for the next cohort are open. Self-paced enrollment is always
                available. If you have already been accepted, your workspace is waiting.
              </p>
            </div>
            <div className="flex w-full gap-2 md:w-auto">
              <PillLink href={APPLY_HREF} tone="light" className="min-w-0 flex-1 md:flex-none">
                Apply
              </PillLink>
              <PillLink
                href={LOGIN_HREF}
                tone="outline-light"
                className="min-w-0 flex-1 text-sm md:flex-none md:text-base"
              >
                Log In
              </PillLink>
            </div>
          </div>
          {/* The card's fixed height crops this; the inner offset crops the screenshot's top. */}
          <div className="relative mt-[52px] hidden aspect-[713/340] w-[598px] max-w-full shrink-0 overflow-hidden rounded-[13.4px] md:block xl:mt-9 xl:w-[713px] xl:rounded-2xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/landing/cta-learner-dashboard.webp"
              alt="A learner's workspace in Btrust Builders, showing this week's live session and readings"
              width={1426}
              height={2191}
              loading="lazy"
              decoding="async"
              className="absolute top-[-36.18%] left-0 h-auto w-full max-w-none"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
