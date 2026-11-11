import { SearchFilterRow } from "@/components/admin/search-filter-row";
import { CohortFilterSelect } from "@/components/faculty/cohort/cohort-filter-form";
import { FacultyShell } from "@/components/faculty/faculty-shell";
import { SubmissionTiles } from "@/components/faculty/submission/submission-tiles";
import { SubmissionsTable } from "@/components/faculty/submission/submissions-table";
import { FileAttachment02 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterSelect } from "@/components/ui/filter-select";
import { LoadError } from "@/components/ui/load-error";
import { Pagination } from "@/components/ui/pagination";
import { TextLink } from "@/components/ui/text-link";
import { getMySubmissionsOverview, listMyCohorts, listMySubmissions } from "@/lib/api/faculty";
import { asPageNumber, isUuid, one, type SearchParams } from "@/lib/search-params";
import { requireFaculty } from "@/lib/session";
import { submissionsHref } from "@/lib/submission-display";
import type { SubmissionFilters } from "@/lib/types/submissions";
import {
  asSubmissionStatusFilter,
  SUBMISSION_STATUS_FILTER_OPTIONS,
} from "@/lib/validation/submission-options";

export const metadata = { title: "Submissions" };

const PATH = "/dashboard/submissions";
const TITLE = "Submissions";
const DESCRIPTION = "Review, score and return learner work";

/**
 * Submissions — Figma 13728:148191: the four tiles and the Submission Queue
 * over the caller's cohorts, from `GET /faculty/submissions/overview` and
 * `GET /faculty/submissions`.
 *
 * Every filter is a URL param read here (lesson 19), so the page stays a server
 * component and a filtered queue is a link: `?cohort=`, `?status=`, `?q=`
 * (learner name or email, or assignment title), `?enrolment=` (one learner —
 * the roster's "View submissions") and `?page=`. Each is narrowed before the
 * request: an unknown status is no filter and a malformed enrolment is
 * dropped, because the API's 400 for either is not something a refresh fixes.
 * A cohort that is not one of the caller's falls back to all, checked against
 * their cohort list before either read (as the Pathways page checks its
 * pathway); without that list it is kept as asked. An enrolment outside their
 * cohorts matches nothing, and the API names the learner only when it is one
 * of theirs; the server clamps `?page=`.
 *
 * The tiles follow the applied cohort, not the other filters: they describe
 * the cohort's review load, and the comp draws them above the filters.
 *
 * Not built: Bulk actions and Export, which the comp draws with no contents.
 */
export default async function FacultySubmissionsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const query = await searchParams;
  const requestedCohort = one(query, "cohort") || undefined;
  const enrolment = one(query, "enrolment");

  const [, cohortList] = await Promise.all([requireFaculty(), listMyCohorts().catch(() => null)]);
  const filters = {
    cohort: cohortList
      ? cohortList.cohorts.find((c) => c.slug === requestedCohort)?.slug
      : requestedCohort,
    status: asSubmissionStatusFilter(one(query, "status")),
    q: one(query, "q")?.trim() || undefined,
    enrolment: enrolment && isUuid(enrolment) ? enrolment : undefined,
    page: asPageNumber(one(query, "page")),
  } satisfies SubmissionFilters;
  const [overview, page] = await Promise.all([
    getMySubmissionsOverview(filters.cohort).catch(() => undefined),
    listMySubmissions(
      filters.cohort,
      filters.status,
      filters.q,
      filters.enrolment,
      filters.page,
    ).catch(() => undefined),
  ]);

  const filtered = Boolean(filters.cohort || filters.status || filters.q || filters.enrolment);
  const whose = page?.learner ? `${page.learner.name}’s` : "one learner’s";

  return (
    <FacultyShell pathname={PATH} title={TITLE} description={DESCRIPTION}>
      {overview ? <SubmissionTiles overview={overview} /> : <LoadError what="the review figures" />}

      {page ? (
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-4 px-6 pt-6">
            <CardHeader
              title="Submission Queue"
              badge={<Badge>{page.total.toLocaleString("en-US")}</Badge>}
              description={
                filters.enrolment ? (
                  <>
                    Showing {whose} submissions.{" "}
                    <TextLink href={submissionsHref({ ...filters, enrolment: undefined, page: 1 })}>
                      Show all learners
                    </TextLink>
                  </>
                ) : undefined
              }
              divider
            />
            {/* A GET form: every control lands in the URL, and a submit drops
                `?page=` — page 4 of the old results means nothing. Keyed by the
                applied filters: the selects hold their own state and the search
                box is uncontrolled, so a client-side navigation that changes the
                URL (the sidebar link clearing every filter) must remount them,
                or they keep the old choices and the next submit reapplies them. */}
            <form
              key={submissionsHref(filters)}
              method="get"
              action={PATH}
              className="flex items-center gap-2 pb-4"
            >
              {filters.enrolment ? (
                <input type="hidden" name="enrolment" value={filters.enrolment} />
              ) : null}
              {cohortList ? (
                <CohortFilterSelect cohorts={cohortList.cohorts} value={filters.cohort} />
              ) : filters.cohort ? (
                // Without the list the select could not name the cohort applied;
                // keep it rather than draw a select that disagrees with the rows.
                <input type="hidden" name="cohort" value={filters.cohort} />
              ) : null}
              <SearchFilterRow
                id="submission-search"
                label="Search submissions"
                placeholder="Search submissions"
                disabled={false}
                defaultValue={filters.q}
                className="min-w-0 flex-1"
                actions={
                  <FilterSelect
                    name="status"
                    label="Filter by status"
                    options={SUBMISSION_STATUS_FILTER_OPTIONS}
                    value={filters.status ?? ""}
                    className="w-40 shrink-0"
                  />
                }
              />
            </form>
          </div>

          {page.rows.length === 0 ? (
            <div className="px-6 pb-6">
              <EmptyState
                icon={FileAttachment02}
                message={filtered ? "No submissions match these filters." : "No submissions yet."}
              />
            </div>
          ) : (
            <>
              <SubmissionsTable rows={page.rows} />
              <Pagination
                page={page.page}
                totalPages={page.totalPages}
                hrefFor={(next) => submissionsHref({ ...filters, page: next })}
              />
            </>
          )}
        </Card>
      ) : (
        <LoadError what="the submission queue" />
      )}
    </FacultyShell>
  );
}
