# Frontend routes

`make routes` prints the authoritative list of paths, derived from the app directory. This file
explains the behaviour around them — the parts a generated list cannot express: which routes
need query parameters, what guards them, and where a user lands after signing in.

## How routing is organised

The frontend is a Next.js App Router app in `apps/frontend/app`.

- **`app/(auth)/`** and **`app/(onboarding)/`** are *route groups*. The parentheses mean they
  contribute no URL segment — `app/(auth)/login/page.tsx` serves `/login`. Each group has a
  `layout.tsx` that wraps its pages in `SplitPanelLayout`, the 736/704 split panel every auth and
  onboarding screen shares.
- **`app/admin/`** is a real path segment; see [Guards](#guards) for how it is protected.
- **`app/dashboard/`** is the ordinary signed-in area.
- **`app/page.tsx`** (`/`) is not a landing page — it resolves where a visitor belongs and
  redirects. Anything that cannot compute that itself sends people here.

Everything not described below carries no behaviour worth documenting — run `make routes` for the
complete list.

## Routes

### Auth

| Route | Notes |
|---|---|
| `/login` | One sign-in page for everyone. Redirects by role — see [Landing](#landing-after-sign-in). |
| `/forgot-password/verify` | Needs `?email=`. Enters the code. Resend is behind a 60s countdown. |
| `/forgot-password/reset` | Needs `?email=&code=`. Sets the new password. |
| `/forgot-password/done` | "All Done!" — does **not** sign the user in; its button goes to `/login`. |
| `/set-password` | Needs `?email=&code=`. Invite activation, and unlike a reset it **does** sign the user in. Reuses the reset-code endpoint because the backend has no invite-token concept. |
| `/register` | Permanent redirect (308) to `/onboarding`. There is no self-serve signup screen. |

### Onboarding wizard

Five steps in order. Entered from an invite email, which may carry
`?src=homerun&email=…&pathway=…&mode=…`; fields the invite supplies are locked and stay locked
for the rest of the wizard.

| Route | Notes |
|---|---|
| `/onboarding` | Clears any leftover draft on mount. |
| `/onboarding/profile` · `/confirm` · `/password` | Steps 1–3. Each redirects back to `/profile` if the draft is incomplete. |
| `/onboarding/complete` | Success. Reached only after the account exists and the cookie is set. |

All eight collected fields are persisted: `POST /auth/signup` now takes `pathway`,
`engagement_mode`, `country`, `timezone`, `github_handle` and `discord_handle` alongside name,
email and password. They are stored as raw machine values (ISO alpha-2, IANA zone, slugs) and are
currently **write-only** — nothing reads them back until a profile screen needs them.

Steps 2–4 redirect back to `/onboarding/profile` if the draft is incomplete (`useStepGuard` in
`components/onboarding/use-onboarding.ts`). The draft lives in `sessionStorage` via
`lib/onboarding-store.ts`; the password is deliberately never persisted there.

### Signed in

| Route | Notes |
|---|---|
| `/dashboard` | Where non-admins land. Admins can visit it too. Still a placeholder. |
| `/admin` | Admin dashboard. Where admins land. See [Guards](#guards) — each page guards itself. |
| `/admin/users` | Manage Users — the user directory. |
| `/admin/pathways` | Academy Pathways — the pathway card grid. |
| `/admin/pathways/[id]` | Pathway detail. `?mode=` picks Live Cohort or Self-paced, `?tab=` picks Overview / Curriculum / Learners; both fall back rather than erroring. `?mode=` is narrowed twice — against the vocabulary, then against the pathway's own `modes`, since a wizard-created pathway may not offer live cohort. |
| `/admin/pathways/new/…` | The Create Pathway wizard — see below. |
| `/admin/cohorts` | Cohorts — the cohort card grid. Create Cohort is a modal on this page, not a route. "View History" (archived cohorts) is drawn and disabled, and `history` is a reserved slug so a cohort cannot shadow that route later. A cohort's status is derived from its dates, never stored. |
| `/admin/cohorts/[id]` | Cohort detail. Matches on id or slug. One long page, not a tabbed one, so `?page=` is the only param — and it is clamped to the roster's page count rather than only checked for being a number, so `?page=999` lands on the last page instead of an empty table. 404s if the cohort does not exist. |
| `/admin/groups` | Live Cohort Homegroups — a two-up card grid. `?cohort=` filters by cohort slug and is narrowed twice: a value at all, then a cohort that exists. An unrecognised slug falls back to All, but a cohort that exists with no groups keeps its tab selected and renders its own empty state, because that is a valid selection rather than a fallback. Create Group is a modal on this page, not a route; `new` is reserved as a slug. Auto-generate opens a two-item menu (for all cohorts / for one), both of which create groups additively — they only place learners who are not in a group yet and never touch one that exists. Auto-assign and the card's edit/link controls are drawn and disabled. |
| `/admin/groups/[id]` | Group detail — header plus one Roster card, and deliberately no KPI tile row (the comp draws none). Matches on id or slug. `?page=` is the only param and is clamped to the group's own page count. 404s if the group does not exist. **Delete is wired**, behind a confirmation the design does not draw: the mutator clears each member's `homegroup` first, so they return to the cohort ungrouped rather than stranded, and the page redirects to the index. |

The two admin screens are built from Figma "Super Admin Dashboard" (`12489:71503` and
`12489:72115`). Their content is mock data from `lib/mock/admin.ts` — see that file for what has to
exist on the backend before it can be real. The seven other items in the admin sidebar are
rendered as the design draws them but are deliberately not links, because their pages do not exist
yet. (That count was wrong twice before this: the sidebar has twelve nav items, of which five are
now routes.)

### Create Pathway wizard

Four steps and a success screen, one route each. `/admin/pathways/new` itself only redirects to
`/details`; that page has to exist or the segment is unregistered and `/admin/pathways/new` falls
through to `[id]`, which 404s. `"new"` is a reserved slug for the same reason.

| Route | Notes |
|---|---|
| `/admin/pathways/new/details` | Step 1. The entry point — no guard beyond the created-slug bounce. |
| `/admin/pathways/new/curriculum` · `/lectures` · `/review` | Steps 2–4. Each redirects to `/details` if the steps before it are incomplete. |
| `/admin/pathways/new/done` | Needs `?slug=`. A server component, so it survives a refresh. |

The draft lives in `sessionStorage` via `lib/pathway-draft-store.ts`, the same shape as the
onboarding store — and for the same reason it is not a server-side fixture: those are process
memory shared by every user, so two admins would overwrite each other mid-wizard.

Steps 1–4 are client components; only `/done` is server-rendered. It is also the only screen that
reads the created pathway back, which is why the slug travels in the URL: both of its buttons link
to the new pathway, and a client page cannot import the fixtures.

Once a pathway has been created, every wizard step redirects to it. Without that, pressing Back
out of the success screen would land either on a blank form (if the draft were cleared) or on a
live "Create Pathway" button that would make a duplicate (if it were kept).

**Known limitation:** `lib/data/pathways.ts` is the learner-facing vocabulary and is `as const`,
so it cannot grow at runtime — and must not, since a client component imports it. A pathway
created through the wizard is therefore visible to the admin screens but not to the onboarding
pathway picker or the dashboard's distribution chart. That resolves when there is a pathways table.

## Guards

Three separate mechanisms, in the order a request meets them.

**1. `proxy.ts` — edge, cookie presence only.**
Redirects signed-out requests for the protected sections to `/login`, and sends an already-signed-in
visitor away from the guest-only pages. See the route lists and the reasoning for what is
deliberately omitted in `proxy.ts` itself.

This is *not* the real gate: middleware sees an opaque cookie, so it cannot verify the JWT or read
roles. It only skips a render for an obviously signed-out request.

**2. `requireAdmin()` in each admin page — the real gate.**
`lib/session.ts` exports `requireUser()`, which validates the token against `GET /auth/me`, and
`requireAdmin()`, which additionally requires the `admin` role and redirects a signed-in non-admin
to wherever they do belong.

> **Every page under `app/admin/` must call `requireAdmin()` itself.** `app/admin/layout.tsx` calls
> it too, but that is a backstop for the initial page load, *not* a guarantee. Next.js is explicit
> that a layout cannot gate its children — layouts do not re-render on client-side navigation, and
> a layout does not control whether the rest of the route renders; segments reach the RSC payload
> regardless. See [the Next.js authentication guide](https://nextjs.org/docs/app/guides/authentication).

`requireUser` is wrapped in React's `cache`, so the layout and the page share one `/auth/me` round
trip per request — the duplicate call is free. Measured: 50 requests to `/admin` produce exactly 50
`/auth/me` calls, not 100.

**3. Per-page `requireParams()` — missing query parameters.**
From `lib/search-params.ts`. Redirects when a URL lacks something the screen cannot render without:

| Page | Requires | Falls back to |
|---|---|---|
| `/forgot-password/verify` | `email` | `/forgot-password` |
| `/forgot-password/reset` | `email`, `code` | `/forgot-password` |
| `/set-password` | `email`, `code` | `/forgot-password` |

## Landing after sign-in

`landingPath()` in `lib/session.ts` decides it: admins get `/admin`, everyone else `/dashboard`.
Used by `login` and `activateAccount` in `app/actions/auth.ts`, and by `/` — which exists purely to
resolve this, so a caller that cannot read roles (the edge proxy) can redirect there instead of
guessing. Roles come from `AuthResponse.user.roles`, which `POST /auth/login` already returns.

The role vocabulary is constrained by the database to `student | instructor | admin`, defaulting to
`{student}` (see `users_roles_valid` in `apps/backend/migrations/20260328000000_create_users.sql`).
A user may hold several; holding `admin` is what changes the landing page.

There is currently **no way to grant the admin role through the app** — it is a SQL update:

```sql
UPDATE users SET roles = '{student,admin}' WHERE email = '…';
```

## Known gaps

### Groups

Groups live in `lib/mock/groups.ts`, process memory like the rest. `Group.cohortId` references
`Cohort.id` with nothing enforcing it.

Membership is the interesting part. The map is keyed by group and holds learner **ids**, not
copies, so a learner removed from a cohort cannot go on rendering in a group. It is seeded by
bucketing each cohort's roster on the `homegroup` string `buildRoster` already writes, and any
learner whose bucket has no seeded group has that label **cleared** — a learner in no group must
not claim one, or the cohort detail shows a Homegroup the Groups index cannot show a card for.
Because that clearing happens at seed time, `app/admin/cohorts/[id]/page.tsx` calls
`ensureGroupsSeeded()` before rendering its roster; the fixture dependency itself stays
one-directional, groups -> cohorts.

Every seed's capacity is >= its bucket size, and that is an invariant rather than a coincidence:
a seed that truncated its bucket would leave learners labelled for a group that excluded them.

`lib/mock/pathways.ts` keeps its own `LEARNERS` array with hardcoded homegroups that no `Group`
backs, so the pathway Learners tab can still disagree. Pre-existing, and out of scope here.

### Cohorts

Cohorts live in `lib/mock/cohorts.ts`, which is process memory: it resets on restart and an HMR
reload drops anything just created. `Cohort.pathwaySlug` references `Pathway.slug` with nothing
enforcing it — there is no FK because there are no tables. The seeded date ranges deliberately
straddle the build date so both the Live and Upcoming pills are reachable in the browser; they
have a shelf life, and the fix is a backend rather than cleverer fixtures.


### Security

**The role check is frontend-only.** `apps/backend/src/middleware/auth.rs` decodes `roles` from the
JWT on every request and then discards them — `AuthUser` keeps only `id`. So no API endpoint is
role-gated, and `/api/[...proxy]` forwards the Authorization header straight through: anyone who
copies their token out of devtools reaches any future admin endpoint. `/admin` keeps the UI out of
the way; **it is not a security boundary.** The fix is an `AdminUser` extractor returning 403, and
it is cheapest now, while it has no call sites.

**Nothing is rate limited.** The resend countdown on the code screen is a courtesy to the user, not
a control — a direct `POST /auth/forgot-password` loop is unimpeded. Note also that resending
*invalidates* the previously emailed code.

**The reset code travels in the query string** between `/forgot-password/verify` and `/reset`, so it
lands in browser history and access logs. A short-lived httpOnly cookie would fix it.

### Convenience

**No in-app role management.** Granting admin is a SQL update (above). `/admin/users` shows a role
column but cannot change one: there is no endpoint behind it, and the table is fixtures. Note the snippet *overwrites*
the roles array, so applying it to an instructor silently demotes them — prefer `array_append` if
the user may already hold another role.

### Content Editor

| Route | Notes |
|---|---|
| `/admin/pathways/[id]/content/[itemId]` | Edits one lecture's content. Reached from "Add content" on a curriculum item, or "Preview lecture" in that item's menu. 404s if the pathway or the item does not exist. |

Content is a list of typed blocks on `WeekItem.blocks` — heading, paragraph, quote, image, video,
document, link and code. Prose blocks hold **markdown**, rendered by `lib/markdown.tsx`, which
supports exactly the eight marks the editor's toolbar can insert and nothing else. That closed
grammar is why there is no markdown dependency and no sanitiser: nothing ever renders
author-supplied HTML, so there is no markup to trust.

The editor autosaves, debounced, through `saveLectureContentAction`. As everywhere else in the
admin section that writes to `lib/mock`, "Saved" means written to the server's process memory —
it does not survive a restart.
