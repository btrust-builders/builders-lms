import "server-only";
import { cache } from "react";
import { serverFetch } from "@/lib/api-client";
import { toLearnerPage } from "@/lib/api/learners";
import { shareOf } from "@/lib/analytics-display";
import { getAuthCookie } from "@/lib/auth";
import type { ModeStats, ProgramOverview } from "@/lib/types/analytics";
import type { LearnerPage } from "@/lib/types/learners";
import { GRADE_BUCKETS } from "@/lib/validation/analytics-options";
import type { EngagementMode } from "@/lib/validation/pathway-options";
import type {
  AnalyticsOverviewResponse,
  ModeAnalyticsResponse,
} from "@builders-lms/api-types";

/**
 * Program analytics, from the backend — every figure counted from
 * `enrolments`. What the page cannot get from here (scores, attendance,
 * check-ins, last active, module completion) is not recorded anywhere, and
 * the page says "Not tracked yet" rather than inventing it.
 */

/** The overview response as the cards draw it — the admin page's and the faculty one's. */
export function toProgramOverview(dto: AnalyticsOverviewResponse): ProgramOverview {
  const graded = dto.totalEnrolments;
  return {
    totalEnrolments: dto.totalEnrolments,
    liveLearners: dto.liveLearners,
    selfPacedLearners: dto.selfPacedLearners,
    activeLearners: dto.activeLearners,
    completedLearners: dto.completedLearners,
    averageProgress: dto.averageProgress,
    gradeBuckets: GRADE_BUCKETS.map((bucket) => ({
      key: bucket.key,
      label: bucket.label,
      learners: dto.progressBuckets[bucket.key],
      percent: shareOf(dto.progressBuckets[bucket.key], graded),
    })),
    atRiskTotal: dto.atRiskTotal,
    atRisk: dto.atRisk,
    pathwayProgress: dto.pathwayProgress.map((p) => ({
      key: p.slug,
      label: p.title,
      percent: p.percent,
    })),
    enrolmentsByMonth: dto.enrolmentsByMonth,
  };
}

/** Throws `ApiError`; the page gives each tab its own fallback. */
export const getAnalyticsOverview = cache(async function getAnalyticsOverview(): Promise<ProgramOverview> {
  const dto = await serverFetch<AnalyticsOverviewResponse>("/analytics/overview", {
    token: await getAuthCookie(),
  });
  return toProgramOverview(dto);
});

export interface ModeAnalytics {
  stats: ModeStats;
  /** Every pathway, newest enrolment first; the server clamps the page. */
  learners: LearnerPage;
}

/** One engagement mode's tab. Throws `ApiError`. */
export const getModeAnalytics = cache(async function getModeAnalytics(
  mode: EngagementMode,
  page: number,
): Promise<ModeAnalytics> {
  const dto = await serverFetch<ModeAnalyticsResponse>(
    `/analytics/learners?mode=${encodeURIComponent(mode)}&page=${page}`,
    { token: await getAuthCookie() },
  );
  return { stats: dto.stats, learners: toLearnerPage(dto.learners) };
});
