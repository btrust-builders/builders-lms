import { monthTick } from "@/lib/analytics-display";
import type { EnrolmentMonth } from "@/lib/types/analytics";
import {
  barHeight,
  barX,
  CHART,
  CHART_SERIES,
  chartMax,
  chartTicks,
  valueY,
} from "@/lib/validation/analytics-options";

/**
 * The enrolments chart — Figma 12489:92539 ("LMS Platform Engagement"), the
 * only chart in the product.
 *
 * The comp plots weekly active learners, which nothing records. This plots
 * what IS recorded: enrolments started each month, by mode, over the twelve
 * months ending with this one — the same two series, the same twelve bars.
 *
 * Hand-rolled SVG, and a SERVER component. The Figma export is literally twelve
 * stacked rects, six rules and two rows of text; a charting library would buy
 * tooltips the comp does not draw, in exchange for a client island on an
 * otherwise fully server-rendered page and a ninth runtime dependency in a repo
 * that has eight. Same reasoning as the event calendar shipping zero client JS.
 *
 * TWO DEVIATIONS, both in `analytics-options.ts` with their full reasoning:
 *
 *  1. The comp's Y axis reads 1000/750/500/250/50/0 at EQUAL spacing, which is
 *     not a scale — no bar drawn against it can be read. This uses a linear
 *     axis in six even steps, its top scaled to the tallest bar (`chartMax`).
 *  2. The comp stacks THREE segments but its legend names two. The unnamed
 *     gray-200 cap is dropped: where geometry and label disagree, the label
 *     wins (lesson 38), and the platform has exactly two engagement modes.
 *
 * The comp's twelve bar values were dragged by hand — only eight distinct bar
 * SVGs for twelve months, with fractional pixel heights — so the geometry here
 * is faithful and the numbers come from the data.
 */

const SERIES_LABELS = CHART_SERIES.map((s) => s.label).join(" and ");

/**
 * A rect with only its TOP two corners rounded, as the comp draws every bar.
 *
 * `rx` on an SVG rect rounds all four, and a stacked bar needs a square bottom
 * so the segments meet without a seam. The radius is clamped to half the width
 * and to the height, so a short top segment degrades to a nub rather than
 * inverting the arc.
 */
function topRoundedRect(x: number, y: number, w: number, h: number, r: number) {
  if (h <= 0) return "";
  const radius = Math.min(r, w / 2, h);
  return [
    `M${x},${y + h}`,
    `V${y + radius}`,
    `A${radius},${radius} 0 0 1 ${x + radius},${y}`,
    `H${x + w - radius}`,
    `A${radius},${radius} 0 0 1 ${x + w},${y + radius}`,
    `V${y + h}`,
    "Z",
  ].join("");
}

export function EnrolmentsChart({ data }: { data: EnrolmentMonth[] }) {
  const labels = data.map((month) => monthTick(month.month));
  const max = chartMax(Math.max(0, ...data.map((month) => month.live + month.selfPaced)));
  const baseline = valueY(0, max);

  return (
    <>
      <svg
        viewBox={`0 0 ${CHART.width} ${CHART.height}`}
        className="w-full"
        role="img"
        aria-label={`Enrolments started by month, ${SERIES_LABELS}`}
      >
        {/* Gridlines only — the comp draws no axis spine. */}
        {chartTicks(max).map((tick) => (
          <g key={tick.value}>
            <line
              x1={CHART.padLeft + CHART.gridInset}
              x2={CHART.width}
              y1={tick.y}
              y2={tick.y}
              strokeLinecap="round"
              className="stroke-gray-100"
            />
            <text
              x={CHART.padLeft - 8}
              y={tick.y}
              dominantBaseline="middle"
              textAnchor="end"
              className="fill-gray-700 text-[12px]"
            >
              {tick.value}
            </text>
          </g>
        ))}

        {data.map((month, index) => {
          const x = barX(index);
          const live = barHeight(month.live, max);
          const selfPaced = barHeight(month.selfPaced, max);
          const liveY = baseline - live;

          return (
            <g key={month.month}>
              {/* Live Cohort sits on the baseline and Self Paced stacks on it,
                  so only whichever segment ends up on top takes the cap. */}
              {selfPaced > 0 ? (
                <>
                  <rect
                    x={x}
                    y={liveY}
                    width={CHART.barWidth}
                    height={live}
                    className={CHART_SERIES[0].fill}
                  />
                  <path
                    d={topRoundedRect(
                      x,
                      liveY - selfPaced,
                      CHART.barWidth,
                      selfPaced,
                      CHART.barRadius,
                    )}
                    className={CHART_SERIES[1].fill}
                  />
                </>
              ) : (
                <path
                  d={topRoundedRect(x, liveY, CHART.barWidth, live, CHART.barRadius)}
                  className={CHART_SERIES[0].fill}
                />
              )}
              <text
                x={x + CHART.barWidth / 2}
                y={baseline + 24}
                textAnchor="middle"
                className="fill-gray-600 text-[12px]"
              >
                {labels[index]}
              </text>
            </g>
          );
        })}

        <text
          x={CHART.padLeft + (CHART.width - CHART.padLeft) / 2}
          y={CHART.height - 8}
          textAnchor="middle"
          className="fill-gray-600 text-[12px] font-medium"
        >
          Month
        </text>
        <text
          x={12}
          y={baseline / 2}
          textAnchor="middle"
          transform={`rotate(-90 12 ${baseline / 2})`}
          className="fill-gray-600 text-[12px] font-medium"
        >
          Students
        </text>
      </svg>

      {/* The chart is pixels, and the comp draws no tooltip, so without this
          there is nothing for a screen reader to read. Same `sr-only` device
          the event calendar's caption uses. */}
      <table className="sr-only">
        <caption>Enrolments started by month</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            {CHART_SERIES.map((series) => (
              <th key={series.key} scope="col">
                {series.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((month, index) => (
            <tr key={month.month}>
              <th scope="row">{labels[index]}</th>
              <td>{month.live}</td>
              <td>{month.selfPaced}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
