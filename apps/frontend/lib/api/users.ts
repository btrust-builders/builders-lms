import "server-only";
import { cache } from "react";
import { narrowed } from "@/lib/api/narrowed";
import { serverFetch } from "@/lib/api-client";
import { getAuthCookie } from "@/lib/auth";
import { primaryRole, soleMode } from "@/lib/admin-display";
import { countryLabel } from "@/lib/data/countries";
import type { AdminUser } from "@/lib/types/admin";
import { USER_STATUSES } from "@/lib/validation/admin-options";
import type {
  DirectorySummaryResponse,
  DirectoryUserResponse,
  UserDirectoryResponse,
} from "@builders-lms/api-types";

/**
 * The admin user directory, from `GET /users`.
 *
 * The pathway cell (latest enrolment plus a count) and the country name are
 * composed here; the role pill is composed at render from the `role` and
 * `mode` picked here. `status` is derived server-side and only narrowed.
 */

export interface DirectoryPage {
  users: AdminUser[];
  total: number;
  /** The server's clamped page, not the one asked for. */
  page: number;
  totalPages: number;
  summary: DirectorySummaryResponse;
}

function toAdminUser(dto: DirectoryUserResponse): AdminUser {
  const others = dto.enrolmentCount - 1;
  return {
    id: dto.id,
    name: dto.name,
    email: dto.email,
    countryCode: dto.country ?? "",
    countryName: dto.country ? countryLabel(dto.country) : "—",
    role: primaryRole(dto.roles),
    mode: soleMode(dto.modes),
    // The most recent enrolment, and how many more — a person on two pathways
    // is not shown as being on one.
    pathway: dto.pathwayTitle && (others > 0 ? `${dto.pathwayTitle} +${others}` : dto.pathwayTitle),
    status: narrowed("user", dto.id, "status", dto.status, USER_STATUSES, "active"),
  };
}

/**
 * One page of the directory. `q` and `role` arrive already normalised by the
 * page; blank ones are left off the URL rather than sent empty.
 *
 * Positional arguments, not an options object: React's `cache` memoises by
 * argument identity, and a fresh object literal per call would never hit.
 *
 * Throws `ApiError`; the page decides what a failure looks like.
 */
export const listUsers = cache(async function listUsers(
  page: number,
  q: string,
  role: string,
): Promise<DirectoryPage> {
  const params = new URLSearchParams({ page: String(page) });
  if (q) params.set("q", q);
  if (role) params.set("role", role);

  const dto = await serverFetch<UserDirectoryResponse>(`/users?${params}`, {
    token: await getAuthCookie(),
  });
  return { ...dto, users: dto.users.map(toAdminUser) };
});
