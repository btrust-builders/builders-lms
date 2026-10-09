"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { SearchFilterRow } from "@/components/admin/search-filter-row";
import { UserRoleFilter } from "@/components/admin/user-role-filter";

/** Fewer characters than this match too much to be worth a request. */
const MIN_QUERY_LENGTH = 3;
/** Long enough that a word typed at speed is one request, not one per key. */
const DEBOUNCE_MS = 300;

/**
 * The user directory's search and role filter: searches as you type.
 *
 * Still the plain GET form underneath — `?q=` and `?role=` live in the URL,
 * Enter still submits, and without JavaScript it works as before. With it,
 * every submit becomes a client navigation, so the input keeps focus and the
 * list re-renders in place instead of the page reloading under the cursor:
 * - typing three or more characters searches after a short pause;
 * - clearing the box (including the field's own × button) shows everyone
 *   again at once;
 * - one or two characters leave the current results alone.
 * Each search drops `?page=` — page 4 of the old results means nothing.
 *
 * `router.replace` for typing, so a word is one history entry, not one per
 * pause; `push` for a deliberate Enter or role change. Inside a transition, so
 * the route's loading skeleton is not shown over the list being refined.
 */
export function UserDirectorySearch({ q, role }: { q: string; role: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const timer = useRef<number | undefined>(undefined);

  function navigate(form: HTMLFormElement, mode: "push" | "replace") {
    window.clearTimeout(timer.current);
    const data = new FormData(form);
    const next = new URLSearchParams();
    const query = String(data.get("q") ?? "").trim();
    const nextRole = String(data.get("role") ?? "");
    if (query) next.set("q", query);
    if (nextRole) next.set("role", nextRole);
    const href = next.size > 0 ? `${pathname}?${next}` : pathname;
    startTransition(() => router[mode](href, { scroll: false }));
  }

  // Back/forward changes `q` without remounting the field (it is deliberately
  // unkeyed, or every search would remount it and steal focus), so bring the
  // text in line — unless someone is typing in it.
  useEffect(() => {
    const field = formRef.current?.elements.namedItem("q");
    if (field instanceof HTMLInputElement && document.activeElement !== field) {
      field.value = q;
    }
  }, [q]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <form
      ref={formRef}
      role="search"
      method="get"
      className="pb-4"
      aria-busy={pending}
      onSubmit={(event) => {
        event.preventDefault();
        navigate(event.currentTarget, "push");
      }}
      onInput={(event) => {
        const field = event.target;
        if (!(field instanceof HTMLInputElement) || field.name !== "q") return;
        window.clearTimeout(timer.current);
        const value = field.value.trim();
        if (value === q) return;
        const form = event.currentTarget;
        if (value.length === 0) navigate(form, "replace");
        else if (value.length >= MIN_QUERY_LENGTH) {
          timer.current = window.setTimeout(() => navigate(form, "replace"), DEBOUNCE_MS);
        }
      }}
    >
      <SearchFilterRow
        id="user-directory-search"
        label="Search users"
        placeholder="Search by name or email..."
        disabled={false}
        defaultValue={q}
        // Keyed on the URL's role so back/forward remounts it with the right
        // value instead of keeping the last one chosen.
        actions={<UserRoleFilter key={role} value={role} />}
      />
    </form>
  );
}
