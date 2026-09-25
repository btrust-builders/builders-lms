# Create Pathway wizard

Figma: Admin Dashboard > Pathways > Create Pathway — `12489:81764` / `82037` / `82553` / `83972`
/ `85174`. The 4 Content Editor frames are a separate slice.

Revised after a design review. Six findings changed the plan; the two marked **BLOCKING** are
correctness bugs that ship the moment the wizard does.

## Data layer

- [x] `lib/validation/pathway-options.ts` (stays **zod-free**) — `PATHWAY_LEVELS` runtime array,
      `ENGAGEMENT_CHOICES` and `PUBLISH_TIMING` as `{value,label}`, the `both → [live,self]` mapping
- [x] `lib/validation/pathways.ts` — `createPathwaySchema`, importing and re-exporting the above
- [x] `lib/mock/pathways.ts` — `addPathway()`: own title/slug, `coverUrl: null`
      (**load-bearing** — the `/images/pathways/<slug>.webp` template would render a broken img
      and skip the initials fallback), `status: "Draft"`, `MAX_FIXTURES` cap
- [x] `uniqueSlug()` — collision suffix, `"new"` reserved, `|| "pathway"` for a title that
      slugifies to empty (emoji/CJK)
- [x] `pathwayCount`/`engagementModeCount` → one `pathwayCounts()` function; they freeze at 6 today
- [x] Reword the live-cohort INVARIANT: it is true of the *fixtures*, not of created pathways
- [x] Document that `pathwayDistribution` (lib/mock/admin.ts) and the onboarding pathway `<Select>`
      cannot see wizard pathways — `PATHWAY_OPTIONS` is `as const` and must stay that way

## BLOCKING: record-aware mode resolution

- [x] `app/admin/pathways/[id]/page.tsx` — `asEngagementMode` only asks "is this a valid mode",
      not "does *this* pathway offer it". A self-paced-only pathway (which the wizard can now
      create) falls back to `live-cohort`, renders Breakout Groups / Faculty / Live Sessions, and
      leaves no tab active. This is lesson 43 again. Resolve against `pathway.modes`.

## BLOCKING: no client-side zod

- [x] Step completeness predicates hand-written in a zod-free module. Copying
      `profile/page.tsx`'s `safeParse` + `fieldErrorsOf` into four client pages would ship 69 kB
      gzip to four admin routes. `lib/validation/form-errors.ts` imports zod on line 1 — never
      import it from a client component.

## Draft store

- [x] `lib/pathway-draft-store.ts` — `"use client"`, modelled on `lib/onboarding-store.ts`
- [x] `sanitizeDraft()` — a hand-written validator, NOT the shallow `{...EMPTY, ...JSON.parse}`
      merge onboarding uses. That is safe for eight scalars and crashes on a stale nested
      `weeks: [{title: null}]`. Drop the blob outright on a version mismatch.
- [x] Targeted mutators in the store, not nested spreads at five call sites: `addWeek`,
      `updateWeek`, `removeWeek`, `moveWeek`, `addItem`, `updateItem`, `removeItem`, `moveItem`
- [x] `W.01` labels rendered from array position, never stored — reordering must renumber
- [x] Objectives stored as `{id, text}[]` so rows key on id; keying on index or text loses the
      caret on a duplicate

## Submission

- [x] `app/actions/pathways.ts` — `createPathway(prev, draft)` takes a **typed payload**, not
      FormData. `formText` returns `""` for a missing key and `JSON.parse("")` throws a 500; and
      `z.flattenError` keys on the first path segment only, so nested week/item errors collapse —
      and the review step has no fields to show them against anyway.
- [x] Returns `{ slug }` rather than redirecting, so the client can clear the draft and record
      `createdSlug` before navigating
- [x] Every step guard gains a `createdSlug` clause → Back from `/done` lands on the new pathway,
      not a blank form (draft cleared) and not a live duplicate-submit button (draft kept)
- [x] Regenerate week/item ids server-side; client-minted ids are not trustworthy

## Guards and entry

- [x] Predicate-based step guard. The onboarding one does `Boolean(data[field])` — `Boolean([])`
      is `true`, so an empty `weeks` array would pass.
- [x] `detailsComplete` / `curriculumComplete` compose; `/review` needs the latter or it renders a
      summary of blank rows
- [x] Draft reset happens on the **entry button** and on Cancel — not `ResetDraftOnMount` on
      `/details`, which would wipe the draft every time you navigate Back from `/curriculum`
- [x] `CreatePathwayButton` client trigger, following `PostNoticeButton`/`InviteUsersButton`, so
      `app/admin/pathways/page.tsx` stays a server component

## Component extensions

- [x] `ChipGroup` — accept `readonly SelectOption[]`, not `string[]`. Today the *display copy*
      would be what lands in sessionStorage, so a Figma copy tweak invalidates every saved draft.
- [x] `Toggle` — needs an unbordered variant; it is a compact pill and step 2's label is a full
      sentence
- [x] `AccordionItem` — needs controlled `open`/`onToggle`; "adding a week opens it" cannot be
      expressed with uncontrolled `<details>`
- [x] `SuccessScreen` — add `secondaryCta`; screen 5 has two buttons

## New components

- [x] `components/admin/pathway/wizard-stepper.tsx` — a `<nav><ol>` of links with
      `aria-current="step"`. Not built on `ProgressSteps`, which is a `role="progressbar"`.
      Lives in `admin/pathway/` until a second wizard wants it.
- [x] `components/ui/drag-handle.tsx` + reorder hook — keyboard first (↑/↓ on a real `<button>`,
      `aria-live` announcement), then HTML5 drag for the pointer. `onDragOver` must
      `preventDefault()` or drop never fires. Desktop-only, which the admin section already is.
- [x] `components/ui/repeatable-fields.tsx` — the Learning Objectives rows; trash is *absent* on
      row 1, not disabled
- [x] Dropzone — inline in the details step, not a `ui/` primitive; a primitive that can only ever
      be disabled is not a primitive. No real `<input type="file">`.
- [x] Amend the `curriculum-tab.tsx` header comment that says DnD "needs a dependency the project
      does not have" — once this ships, that misleads

## Tokens and icons

- [x] `--color-secondary-100: #e9efff` (the stepper's 4px ring), `--color-secondary-700: #314373`
      (current step label), `--text-display-xs` (Figtree 24/32 — confirmed, the "Create Pathway"
      heading)
- [x] `Check` icon — the set has `CheckSquare` and `CheckCircle` but no bare check
- [x] `UploadCloud` icon
- [x] Fourth `Button` variant for the `secondary-500`-filled Skip / Add lecture contents

## Routes

- [x] `new/page.tsx` redirect, `new/details`, `new/curriculum`, `new/lectures`, `new/review`
- [x] `new/done/page.tsx` — server component, `requireParams(["slug"])`, survives a hard refresh
- [x] Wizard pages supply their own `<h1>`: `AdminShell` with `back` renders none

## Verification

- [x] `tsc --noEmit`, `eslint .`, `pnpm --filter web build`
- [x] Walk the wizard; new pathway on the index, count badge off 6, detail page renders
- [x] **Create a self-paced-only pathway** and confirm its detail page shows Self-paced content
      with the tab active — the blocking fix above
- [x] Bundle: `grep -l ZodError .next/static/chunks/*.js`, then confirm no
      `/admin/pathways/new/*` manifest references it
- [x] Screenshot all 5 steps against `scratchpad/figma/cp1-details.png` … `cp5-success.png`
- [x] Keyboard-only reorder of a week and an item; focus follows the moved row
- [x] Guards: deep-link `/review` empty; Back after a successful create
- [x] `docs/routes.md` and `figma-mcp.md`

## Noted, not fixed (report to the user)

- `/onboarding/profile` already ships 69 kB gzip of zod — lesson 40 is still live on that one
  route. Pre-existing, out of this slice's scope.
- `pathways` is a module-level array: in a multi-replica deploy the post-create redirect can land
  on a replica that does not have it, and an HMR reload drops it in dev (lesson 44).

---

## Review

Shipped the 5 wizard frames. The Content Editor (4 frames) stays a separate slice.

### What was built

**Routes** — `/admin/pathways/new` (redirect) plus `details`, `curriculum`, `lectures`, `review`,
`done` under a shared layout. Steps 1–4 are client components; `/done` is server-rendered so it
survives a refresh and can name the pathway without the draft.

**Draft** — `lib/pathway-draft-store.ts`, modelled on the onboarding store: a `"use client"`
module-level store mirrored to `sessionStorage`, read through `useSyncExternalStore`. Targeted
mutators (`addWeek`, `moveItem`, …) rather than one shallow-merge patch, since the draft nests.
A hand-written `sanitizeDraft` instead of `{...EMPTY, ...JSON.parse}` — that merge is safe for the
onboarding draft's eight scalars and would hand `.map()` a string here.

**Submission** — `createPathway` takes the draft as a typed payload, not FormData. It returns
`{ ok, slug }` rather than redirecting, so the client can navigate and the success screen can link
to the pathway twice.

### Three bugs found and fixed along the way

1. **Self-paced pathways rendered as live cohort.** `asEngagementMode` only asked whether a mode
   is valid, never whether *this* pathway offers it, so the first self-paced-only pathway would
   have shown Breakout Groups and Faculty with no tab selected. Now narrowed twice. Verified by
   forcing `?mode=live-cohort` on a self-paced-only pathway — it resolves to Self-paced and stays
   active. This was the thing flagged as "noted, not fixed" at the end of the previous slice; the
   wizard turned it from a curiosity into a real path.
2. **The index count badge froze at 6.** `pathwayCount` was a module-scope const over a mutable
   array. Now `pathwayCounts()`. Verified: 7 cards, badge reads 7.
3. **The success screen never appeared.** Review set `createdSlug` then navigated; its own guard
   watches that flag and redirected first. Moved to the destination. Lesson 48.

### Verified

- `tsc --noEmit`, `eslint .`, `pnpm --filter web build` clean; no console errors.
- Walked all five screens; the created pathway appears on the index and its detail page renders
  the objectives and curriculum the wizard collected, with the week `timing` strings rendered into
  the fixtures' own vocabulary.
- **No zod on any wizard route.** The only chunk containing `ZodError` (275 kB) is reached solely
  by `/onboarding/profile`.
- Keyboard reorder moves a week and announces it; labels renumber positionally.
- The dropzone contributes zero tab stops.
- Guards: `/review` with an empty draft bounces to `/details`; a draft carrying `createdSlug`
  bounces to the finished pathway.

### Not fixed, deliberately

- **`/onboarding/profile` ships 275 kB (69 kB gzip) of zod.** Lesson 40 is still live on that one
  route — it is a client component importing `profileSchema` and `fieldErrorsOf`. Pre-existing and
  outside this slice, but it is the anti-pattern this wizard was careful not to repeat four times,
  and it is worth its own change.
- **Wizard pathways are invisible to learners.** `lib/data/pathways.ts` is `as const` and imported
  by a client component, so it cannot grow at runtime. A created pathway shows on the admin
  screens but not in the onboarding pathway picker or the dashboard chart. Documented in
  `addPathway` and `docs/routes.md`; it resolves when there is a pathways table.
- **Fixtures are process memory.** A created pathway does not survive a restart, an HMR reload, or
  a second replica. Documented at the mutator.

---

## `/simplify` pass

Four cleanup agents over the wizard diff (813 tracked lines + 18 new files). Deduped, then applied.

### Fixed

**Reuse**
- **`ENGAGEMENT_CHOICES` retyped the engagement vocabulary and got it wrong** — it shipped
  "Live cohort" where `lib/data/pathways.ts` says "Live Cohort". That file exists specifically to
  stop the modes being spelled two ways, and this put the drift straight back. Now spread from
  `ENGAGEMENT_MODE_OPTIONS`.
- `weekLabel` was defined twice, character for character, in `wizard-steps.ts` and
  `lib/mock/pathways.ts` — and the two must agree, because the Review step and the detail page it
  redirects to both render it. One copy, in `lib/types/pathways.ts`.
- `useHydrated` was a verbatim copy of the onboarding one. Now `lib/use-hydrated.ts`.
- The destructive icon button was `variant="secondary"` plus the same three red utilities in three
  places. Now a `danger` variant, following the `brand` precedent this same change added.
- `SelectOption` moved from `components/ui/select` to `lib/options`, with one `identityOptions`
  helper. `lib/validation/*-options.ts` reaching into a UI component for a two-field interface
  inverted the dependency those files exist to keep light.
- `timeZoneLabel` in `lib/data/timezones.ts` replaces a fourth hand-rolled label lookup.
- `MAX_DESCRIPTION_CHARS` replaces the cap written in four places across the client/server boundary.

**Simplification**
- `reachable` was a required prop restating `WIZARD_STEPS.slice(0, currentIndex + 1)` at five call
  sites. Deleted; the stepper derives it.
- The Cancel button was copy-pasted three times (33 lines). `WizardFooter` renders it from a
  `cancel` boolean.
- `lecturesComplete` was dead. Deleted.
- The item-count badge and week-title markup were repeated across three steps. One `WeekSummary`.
- `sanitizeDraft` unexported; its single-caller `oneOf` generic promoted to `pathway-options.ts`,
  where it also collapses `asEngagementMode`/`asPathwayTab` into one-liners.
- The two fields `sanitizeDraft` exists to protect — `level` and `engagement` — were bare casts.
  Now narrowed against the real lists.
- Dead `if` in `addPathway`: the schema already guarantees both arrays are non-empty.
- Stale docblock on `getPathwayDetail`, and an unused `className` on `SuccessScreen`.

**Altitude**
- **`createdSlug` was a navigation fact living in the persisted document** — written to
  sessionStorage by `updateDraft` and deleted one statement later. It is now module state behind
  `finishDraft(slug)`, so the store owns "a finished wizard has no draft" instead of four routes
  each remembering to check a field.
- `stepOf` moved out of the server action into `wizard-steps.ts`. The action returns the raw zod
  path and no longer imports from `components/`.
- `RESERVED_SLUGS` derives from a shared `WIZARD_SEGMENT`, so renaming the route cannot silently
  free up a slug that would shadow it.
- `SuccessScreen`'s `compact` boolean became `size: "lg" | "md"`.

### Found while verifying

Wiring Details through `useStepGuard` caught a gap I had introduced in this very pass: I wrote a
comment saying every step goes through the guard, but left Details calling `usePathwayDraft()`
directly — so the finished-wizard redirect was still forgettable by exactly the page the review
called inconsistent. Details now uses the guard (without gating its render, since it has no
precondition to fail).

### Skipped

- **Memoising `WeekRow`/`WeekLectures`.** The measured cost only bites at the schema ceiling
  (52 weeks × 10 items); `React.memo` plus `useCallback` plumbing is complexity added to a
  cleanup pass. Revisit if a real draft ever gets large.
- **Moving `min-w-[211px]` out of `SuccessScreen`.** Correct — it is an auth-panel measurement in
  a shared component — but the fix edits two auth pages outside this diff.
- **Real keys for `NOTICE_TYPES`/`INVITE_ROLES`.** `identityOptions` does name an existing defect
  (display copy used as a stored value), but fixing it means changing two zod enums and the
  fixtures that compare against those strings. Its own change.
- **A shared `createSessionDraftStore`.** ~36 lines are genuinely identical between the two draft
  stores, but ~150 of this one's lines are the nested sanitiser and mutators with no counterpart.
  A refactor of two working files, not a defect.
- **Merging `CREATED_DETAIL` into a keyed detail store.** The deeper fix is right — it would also
  delete the `!== "mastering-bitcoin"` special case — but it rewrites fixture code this slice only
  touched at the edges.

### Verified

`tsc`, `eslint` and `pnpm build` clean. Zod still reaches only `/onboarding/profile`. Walked the
wizard end to end by soft navigation: the four steps advance, the pathway is created, and Back out
of the success screen redirects to the new pathway instead of a stale form. Slug collision
handling confirmed (`lightning-basics-2`).

---
---

# Pathway Details menus (Pass 1)

The four "Pathway Details" Figma captions group the detail frames already shipped in `df7a4af`
plus fifteen dropdown-menu frames that were never built. This pass builds the menus; the Content
Editor is Pass 2.

Menu items write to the fixtures, following `addNotice` / `addPathway`. Only items the fixture
layer cannot express stay disabled.

## Pre-work (own commit)

- [x] `Archive` icon — `Trash01` currently labels both "Archive" (`pathway-header.tsx:49`,
      `pathway-card.tsx:66`) and "Remove" (`overview-tab.tsx:155`); a menu offering both cannot
      distinguish them
- [x] New glyphs exported from the Figma menu nodes, not drawn: `Copy01`, `Download01`, `Send01`,
      plus whatever Add-items and External-link use. `Icon20` at `strokeWidth={1.66667}`.
- [x] `--shadow-lg` in `@theme`, lifted from the Figma effect

## The primitive — `components/ui/dropdown-menu.tsx`

- [x] Native Popover API (`popover="auto"` + `popoverTarget`); top layer is the only thing that
      clears `table.tsx:15` (`overflow-x-auto` → `overflow-y: auto`) and `admin-shell.tsx:41`
- [x] `role="menu"` / `role="menuitem"`; trigger gets `aria-haspopup="menu"` + `aria-expanded`
- [x] `aria-expanded` driven by `onBeforeToggle` — `toggle` coalesces
- [x] Focus item 0 on open (popover does not move focus)
- [x] Roving tabindex, wrapping arrows + Home/End, matching `chip-group.tsx:38-50`
- [x] Close on `focusout` when `relatedTarget` is outside — light dismiss is pointer/Escape only
- [x] **The accordion fix, on the primitive**: `onClick` → `preventDefault()` unless the target is
      inside `a,button`. `stopPropagation` does NOT work; top layer does not help, because the
      event path is DOM-based.
- [x] Anchor positioning + `@supports` fallback that measures on `beforetoggle` and **closes on
      scroll**; any scroll listener must be `{ capture: true }` — the scroller is the content
      column, not `window`
- [x] No typeahead; say so in the docblock
- [x] Correct `accordion.tsx`'s docblock

## Data layer

- [x] `PathwayLearner` gains `githubHandle` / `discordHandle` + fixtures
- [x] Mutators in `lib/mock/pathways.ts`: `deleteWeek`, `duplicateWeek`, `addWeekItem`,
      `deleteWeekItem`, `duplicateWeekItem`, `addExternalLink`, `setLearnerStatus`,
      `deleteLearner`, `publishPathway`
- [x] Server actions in `app/actions/pathways.ts`: `requireAdmin()` → mutate → `revalidatePath`

## The menus — `components/admin/pathway/pathway-menus.tsx` (one client module)

Forced by the RSC boundary: the four tab components are server components, so `onSelect`
functions and icon references cannot cross. House precedent is `PostNoticeButton`.

- [x] `WeekActionsMenu` — Edit / Duplicate / **Delete** week
- [x] `ItemActionsMenu` — Edit / Duplicate / Preview (disabled) / **Delete** lecture
- [x] `AddItemsMenu` — Study materials / Discusion questions [sic] / Weekly gameplan / Assignments
- [x] `LearnerActionsMenu` — View profile (disabled) / Github / Discord / Suspend / **Delete**
- [x] `ExternalLinkMenu` — Discord link / Video Call Session / Other link
- [x] `FacultyActionsMenu` — read the frame first
- [x] `PublishMenu` — a **sibling caret button**, not `PublishToggle` itself: switch and
      menu-button roles are mutually exclusive

## Excluded, deliberately

- **Bulk actions.** Three of its four items need dialogs or file generation that do not exist, and
  wiring it needs selection state lifted out of the leaf table into a provider bracketing both the
  card header and the table, in two pages. One working item does not pay for that.

## Verification

- [x] `tsc --noEmit`, `eslint .`, `pnpm --filter web build`
- [x] Keyboard the primitive by hand (no test runner): Enter opens, arrows wrap, Home/End, Escape
      returns focus to the trigger, Tab closes
- [x] **Accordion case**: click the week menu's padding between items — must not collapse the week
- [x] **Clipping case**: menu on the last learner row must not be cut off
- [x] Each live item mutates the fixture and the screen revalidates
- [x] Screenshot each menu against `scratchpad/figma/menus/`
- [x] `figma-mcp.md` session entry

## Review

The primitive plus six menus, all wired to fixture mutators.

### Built

- **`components/ui/dropdown-menu.tsx`** on the native Popover API. Top layer, light dismiss,
  Escape and focus-return come from the platform; the menu role, focus-on-open, arrow navigation
  and close-on-tab-out are written out. No typeahead, deliberately.
- **Six menus** in one client module — week actions, lecture actions, add items, learner actions,
  external link, publish. One client boundary, because all four host screens are server
  components and neither `onSelect` nor an icon reference crosses the RSC boundary.
- **Nine mutators and nine server actions**, following `addNotice` / `addPathway`.
- `PathwayLearner` gained `githubHandle` / `discordHandle`, and `LearnerProgressStatus` gained
  `suspended`.
- `Copy01` and `Send01`, exported from the Figma nodes and normalised onto their grids.
  `--shadow-lg` lifted from the design's two-layer effect.

### Verified in the browser, not by reasoning

- **The accordion trap is real and the guard holds.** Confirmed `panelInsideSummary: true` — the
  menu panel really is a DOM descendant of `<summary>` — then clicked the panel's own div and its
  `ul` and confirmed the week did not collapse either time.
- **The clipping case.** The last learner row's menu renders at y=788 while the scroll container
  ends at y=696 — 92px past an edge that would have cut off an absolutely-positioned menu.
  Anchor positioning put it beside its trigger.
- **Keyboard**: ArrowDown opens and focuses the first *enabled* item (skipping the disabled one),
  arrows wrap both ways, Home/End jump, and a real Escape closes, returns focus to the trigger and
  flips `aria-expanded` to false. Note a synthetic `KeyboardEvent` does *not* trigger light
  dismiss — that first read as a bug and was not one.
- **Live items**: Duplicate week produced a copy carrying its 4 items and renumbered the rest to
  W.03–W.06; Suspend user moved Gloria Yususf from "On track" to "Suspended". Both revalidated.
- `tsc`, `eslint`, `pnpm build` clean.

### Corrected from the plan

The plan called for an `Archive` icon because `Trash01` labels both "Archive" and "Remove". On
checking the Figma frame, **the design itself draws a trash can beside "Archive"** — so the
current code is faithful, not buggy, and none of the six menus offers both actions. Skipped.

### Not built

- **Bulk actions**, for the reasons in the plan — three of four items need dialogs or file
  generation, and it needs the selection state lifted across two pages.
- **Faculty actions menu**: 144×122 in Figma and I did not read its two labels. Rather than guess
  at a menu's contents, it stays as-is until the frame is read.

---
---

# Content Editor (Pass 2)

Figma `12489:85295` / `85391` / `85667` / `86038`, plus the add-block rail and code-language
dropdown. Approach agreed before starting: markdown with an Edit|Preview toggle, URL-based media
blocks.

## Done

- [x] `Block` discriminated union on `WeekItem.blocks` — heading, paragraph, quote, image, video,
      document, link, code — plus `CODE_LANGUAGES`
- [x] `lib/markdown.tsx` — a closed grammar covering exactly the eight marks the toolbar inserts.
      No dependency, and no sanitiser needed because it returns React elements, never HTML.
- [x] `content-blocks.tsx` — per-kind editors, the mark toolbar that writes markdown syntax and
      restores the caret, and the read-only `BlockView`
- [x] `content-editor.tsx` — gutter (insert / drag / delete), debounced autosave with a live
      status, the Edit|Preview switch, the add-block rail
- [x] `saveWeekItemBlocks` mutator + `saveLectureContentAction`
- [x] Route `/admin/pathways/[id]/content/[itemId]` with the breadcrumb
- [x] "Add content" and "Preview lecture" now go there — both had been disabled since the pathway
      slice
- [x] `ListBulleted` and `Play` icons, exported from Figma and normalised onto the 24 grid

## Verified in the browser

- [x] Walked in from "Add content": breadcrumb, title, Edit|Preview, empty-state copy all render
- [x] Added a heading and a paragraph from the rail; typed into both
- [x] The Bold button wrapped the selection — `**Miners** agree on…` — with the caret preserved
- [x] Preview renders `<strong>`, an `<h2>` in the display face, and a real `<ul><li>` list
- [x] **Content survived a full page reload**, which is the proof the autosave wrote through to
      the fixture rather than just flipping the indicator
- [x] `tsc`, `eslint`, `pnpm build` clean; zod still reaches only `/onboarding/profile`

## Two bugs found by looking rather than reasoning

1. **Heading blocks rendered as body text in Preview.** `BlockView` passed the raw text to the
   renderer, so the block's *kind* was lost — a heading block is its text as a heading. Fixed by
   prefixing at the boundary.
2. **The add-block rail opened over the content it was adding to.** It was `left-10` off the "+";
   the comp puts it in the margin to the left. Now `right-full`, measured: rail ends at x=574, the
   gutter starts at 582, content at 628.

Also hit the stale-module trap again (lesson 49): `pathway-menus.tsx` hot-reloaded but
`curriculum-tab.tsx` did not, so "Add content" stayed a `<button>` while "Preview lecture" from
the same edit was already a link. Restarting the dev server fixed it.

## Not built

- **Syntax highlighting** in the code block. No highlighter in the repo or lockfile; the language
  is stored, so this is a later change with no data migration.
- **Publish** on a lecture — drawn and disabled. `WeekItem` has no published state to toggle.

---

## Follow-up fixes

All six requested items, verified in the browser.

- [x] **Schedule publish date** now carries its `Calendar` glyph (still disabled — choosing a date
      needs a picker dialog).
- [x] **Bulk actions menu built.** This needed the selection lift I deferred earlier: the button
      sits in a server-rendered card header while the checkboxes live in the client table, so
      `RowSelectionProvider` now brackets both. `useRowSelection` gained the `count` and `clear` it
      was missing. Export and Delete work; Assign pathway and Change role stay disabled because
      each needs a value picker.
- [x] **Export data** builds a real CSV in the browser from rows the server returns — verified by
      capturing the Blob: correct header row and exactly the two selected learners. No storage
      needed for it, so none was invented.
- [x] **External Links** items have their glyphs: `discord`, `video-recorder`, `link-03`.
- [x] **Add items** has its four: `file-02`, `annotation-question`, `gaming-pad-02`,
      `dotpoints-01`.
- [x] **Segmented control** now has a border on the track and on the selected pill. Measured:
      track `1px #EAECF0`, current `1px #D0D5DD` on white, idle a transparent 1px border so
      switching shifts nothing.

### Corrected while doing it

- Menu items were built with **20px icons and an 8px gap**; the comp says **16px and 12px**. Fixed
  in the primitive, so every menu picked it up.
- The primitive only ruled off the destructive item. Bulk actions has **two** dividers, so
  `MenuItem` gained `separatorBefore`.
- I first normalised the new glyphs onto a 24 grid by offsetting them — wrong, because they are
  16-grid icons and would have rendered two-thirds size. They use the existing `Icon16` wrapper at
  their native stroke widths instead.

---

## `/simplify` pass — menus + Content Editor

Four agents over 1,127 lines of diff and 7 new files. Deduped, then applied.

### Fixed

**Efficiency**
- **Dropdown panels lazy-mount their contents.** The shell stays (it needs a stable id for
  `aria-controls` and something for `showPopover()` to show) but the item list waits for the first
  open. Measured on the curriculum tab: **15 panels, 233 nodes → 15 panels, 0 nodes** until one is
  opened. On a full-scale learners page that is ~3,650 nodes saved. Not a network win — the panels
  were byte-identical, so gzip already ate them — it is parse, hydrate and re-reconcile cost.
- **`saveLectureContentAction` no longer revalidates.** Nothing server-rendered reads `blocks`, so
  every 800ms autosave was forcing a full route re-render and dropping the router-cache entry for
  the pathway, in exchange for no pixel changing.
- **Selection identity is stable** — `useRowSelection` memoises its mutators and its return, so a
  checkbox tick no longer re-renders every row through a fresh context value.

**Reuse**
- **The learners tab was rendering a *disabled* "Invite users" button** while the identical working
  `InviteUsersButton` dialog sat one import away — and the users directory already used it. Real
  regression, now fixed.
- **`UploadPlaceholder`** extracted; the inert dropzone was written twice, the second copy citing
  the first in a comment instead of importing it.
- **The Edit|Preview switch reused `TAB_VARIANTS.segmented`.** It was a hand copy of that skin that
  had *already drifted* — missing the borders added in the previous change for the explicit reason
  that the borderless version "barely reads as buttons".
- `HEADING_CLASS` shared, so a heading looks the same in the textarea and in Preview.

**Simplification**
- `DropdownMenu` forwards its `label` to the trigger, so `kebab()` lost its argument, its
  `Parameters<Parameters<…>>` type reconstruction, and four duplicated template literals.
- `InlineMarkdown` exported; `inline()` lost its `keyPrefix` and its five redundant predicates —
  `split` on a one-group regex already alternates literal/capture, so even indices are plain text
  by construction.
- Two `requestAnimationFrame`s were racing to focus the panel; ArrowUp only worked because rAF
  runs callbacks in order. One path now.
- `dirty` is derived (`blocks !== saved`) rather than a second state every mutation had to
  remember to set — which deleted the `edit()` wrapper.
- One `SAVE_STATE` table instead of the same three-way ternary written twice.
- The `quote` **block kind** was unreachable — `BLOCK_KINDS` is the only constructor and never
  offered it. Deleted from the union and its four dead sites. The quote *mark* in the toolbar is
  the real affordance.
- `MEDIA` hoisted out of render with `dropzone` and `urlLabel` folded in, which also fixed the
  aria-label reading "Paste a video url URL".
- `aria-disabled` dropped — every disabled item is a `<button disabled>`, so `:disabled` is the
  selector.
- Typos corrected and logged: "Discusion" → Discussion, "Shedule" → Schedule. The repo's
  precedent (session 1) is to fix comp typos rather than reproduce them.

**Altitude**
- `exportLearnersAction` returns CSV text. Column order, labels and escaping were split across
  three files with object-key insertion order as the load-bearing contract.
- Comment drift corrected in six places, including a `row-selection-context` docblock that claimed
  two integrations when only one exists.

### Found while applying

- **A bug I introduced:** `duplicateWeek` shallow-spread its items, so a duplicated week's lectures
  shared the *same* `blocks` array as the originals — editing one would have edited both.
- **An agent recommendation that was wrong, and instructive.** Three reviews said the accordion
  `preventDefault` guard belonged on `AccordionItem`'s actions wrapper rather than in the menu
  primitive. I moved it and the page 500'd: `AccordionItem` is deliberately a **server component**,
  so it cannot carry an event handler at all. The guard has to live in the one client component
  nested in that slot. Reverted, with that reason now recorded in both files — which is a better
  comment than either had before.

### Skipped

- **Migrating the users directory to `RowSelectionProvider`.** Three agents flagged the asymmetry
  and they are right, but making it worthwhile means a users bulk menu, which needs
  `deleteUsers`/`usersForExport` mutators and a generalised `BulkActionsMenu` — new behaviour, not
  cleanup. The misleading docblock is fixed to say what is actually wired.
- **`AddBlock` onto the Popover API.** Would delete ~13 lines, but the editor card has no clipping
  ancestor, so the top-layer argument that justifies it for the table menus does not apply — and
  moving to the top layer would mean adding anchor positioning it currently does not need.
- **A shared mark vocabulary** between the toolbar and the renderer. The right idea; for eight
  marks the comment plus an accurate docblock is enough for now.
- **`WeekItem.blocks` → keyed store.** Six lines of `blocks: []` against a second indirection.
  Noted in the type's docblock as convenience rather than a decision.
- **Memoising `Markdown`** (0.048ms on a realistic block) and **splitting the icons module**
  (2 kB gz) — both measured as noise.

### Verified

`tsc`, `eslint`, `pnpm build` clean; zod still reaches only `/onboarding/profile`. In the browser:
panels mount on demand, the accordion guard still holds, the kebab's name comes from the menu,
autosave still settles Unsaved → Saved, a heading renders as a real `<h2>` with inline bold intact,
and the Edit|Preview control now carries the border it was missing.

---

# Cohorts (Pre-work + Pass 1 + Pass 2)

Figma: the Cohorts band, caption `12489:92465`. Nine frames — index `12489:72349`, detail
`12489:90473`, Create Cohort `12489:74924` / `75054`, and five specimens (`75184` faculty
picker, `92490` range calendar, `91788` learner kebab, `91769` bulk, `91824` faculty kebab).

User decisions: two native date inputs instead of the range calendar; lift the learners table
into a shared component; two passes.

## Pre-work

- [x] `lib/mock/slug.ts` — extract `slugify` / `uniqueSlug`, parameterise fallback + `taken`
- [x] Prove the extraction byte-identical (15 titles incl. unicode, emoji-only, collisions)
- [x] `ProgressBar` gains `barClassName` (the fill is a different box from the track)
- [x] `ModalShell.description` optional — Create Cohort draws no supporting line
- [x] `FigureCard` added to `stat-card.tsx`; pathway header's 4 inline tiles converted
- [x] `--color-yellow-600` and `--color-red-300` declared in `@theme`
- [x] **Unplanned:** `cn` was silently dropping `text-display-*`. Root-caused and fixed by
      registering the custom `--text-*` / `--animate-*` namespaces with tailwind-merge.
      Fixed two live bugs in `auth-screen.tsx` / `success-screen.tsx`. Lesson 50.
- [x] tsc / eslint / build clean; zod still 1 chunk (onboarding/profile); fixtures absent
      from client chunks

## Pass 1 — data layer, index, Create Cohort modal

- [x] `lib/types/cohorts.ts`, `lib/types/faculty.ts`, `lib/data/faculty.ts`
- [x] `lib/validation/cohort-options.ts` (zod-free) + `lib/validation/cohorts.ts`
- [x] `lib/cohort-display.ts` — derived status, `dateRangeLabel` (UTC-pinned `Intl`)
- [x] `lib/mock/cohorts.ts` — six seeds, every drawn state reachable, dates straddling today
- [x] `app/actions/cohorts.ts` — `createCohort`
- [x] `app/admin/cohorts/page.tsx` + `cohort-card.tsx` + `cohort-faculty-group.tsx`
- [x] `create-cohort-dialog.tsx` (trigger-only export), `capacity-input.tsx`, `faculty-picker.tsx`
- [x] Verify popover-in-`<dialog>` — stacks above, Escape and light-dismiss close only the popover
- [x] Wiring: sidebar href, quick-link href + caption, two stat cards, `docs/routes.md`, `figma-mcp.md`

### Found while building Pass 1 (all fixed, all measured)

- [x] The capacity stepper read `value` from props, so three clicks batched into one tick
      left it at 1 instead of 4 — lesson 17 exactly. Switched to the updater form.
- [x] React resets a `<form action>`'s **uncontrolled** fields once the action completes,
      including on validation failure. Every field in the dialog is controlled now, or a
      rejected submit hands the admin an empty title box with "Give the cohort a title"
      under it. **Pre-existing elsewhere:** `invite-users-dialog.tsx` loses the admin's
      custom message the same way — measured, not fixed, out of scope.
- [x] Worse version of the same thing for `<select>`: React renders no `selected`
      attribute, so the reset drops it to the first *enabled* option and React never
      re-syncs. The box read "Mastering Bitcoin" while the form held
      "rust-for-bitcoiners" — correcting the date and resubmitting would have created the
      cohort on the wrong pathway. Re-asserted from state after the action settles.

## Pass 2 — shared learners table, then the detail screen

- [x] Part A: `learners-table.tsx`, `learner-actions-menu.tsx`, `lib/types/learners.ts`,
      `lib/csv.ts`, `lib/download.ts`, adapters; pathway `learners-tab.tsx` diff must be zero
- [x] Part A proof: 0 differing pixels on both tabs (2880x1820 / 2880x1644), plus a one-pass
      interaction check — lazy mount, bulk count, kebab items, suspend, CSV, 198px clip escape
- [x] `asPage()` in `lib/search-params.ts`, backported — `?page=999` clamps on both screens now
- [x] `app/admin/cohorts/[id]/page.tsx` + header / stats / learners card / faculty card
- [x] `faculty-tile.tsx` shared with `overview-tab.tsx`; `FacultyContact.status` tightened to a
      union, which fixed an always-green badge
- [x] `cohort-menus.tsx`; `UsersPlus` and `UserEdit` lifted from `12489-91769`. That call also
      corrected the plan: the bulk menu has TWO dividers, not one
- [x] Flip the index card's "View" from disabled to a `Link`

### Found while building Pass 2

- [x] The roster length and the card's `enrolled` disagreed (33 vs 35) — the same
      self-contradiction the comp has. The roster is derived from `enrolled` now, so they
      cannot drift.
- [x] Rosters are keyed by cohort. `lib/mock/pathways.ts` shares one `LEARNERS` array across
      every pathway, so its `deleteLearner` removes a person everywhere; repeating that here
      would have made "remove from this cohort" mean "remove from all of them".

### Found while building Pass 2

- [x] **A name collision in the generator.** Naming from the *count* of existing groups is only
      safe while the letters are contiguous: delete C from A–E and four groups remain, so the
      next name computes to "E" — which already exists. Two groups with one name is unfixable
      downstream, because `homegroup` IS that name. It picks the first unused letter now, which
      also fills gaps left by a delete. Verified against exactly that sequence.
- [x] **Focus was lost on closing an Auto-generate dialog.** `<dialog>` restores focus to
      whatever held it when `showModal()` ran, and that was a menu item inside a popover that had
      since closed — so it landed on `<body>`. The menu returns focus to its trigger now.
      Measured, not assumed; no other dialog needs it because the others open from a button.

## Deliberately not done

- The pathway overview's faculty kebab stays disabled. The specimens match the cohort one, but
  `PathwayOverview.faculty` lives inside the module-level `LIVE_COHORT` object that `POPULATED`
  shares by reference, so a delete mutator would remove the person from every pathway. Fixing
  that is a fixture restructure, not this slice.
- `post-notice-dialog.tsx`'s Audience field stays inert. Cohorts existing makes half-wiring it
  tempting, but its dropdown mixes cohorts, pathways and roles and two of the three still are
  not selectable lists.
- `invite-users-dialog.tsx` still loses the admin's custom message on a validation failure —
  the same React form-reset bug fixed in Create Cohort. Measured, reported, out of scope.
- Archive, View History, Assign Learners, Add Faculty, the header pencil, Send Message and the
  faculty Bulk actions are all drawn and disabled. Each needs a screen or picker that does not
  exist; Archive additionally has no confirm dialog and no Archived pill.

---

# Groups (Pre-work + Pass 1 + Pass 2)

Figma: the Groups band, caption `12489:92466`, x = 25369 → 28695. Seven nodes — index
`12489:72409`, detail `12489:91120`, Create Group `74443`/`74577`, Auto-generate `74656`/`74790`,
and the menu specimen `91778` (misnamed "Bulk action dropdown").

User decisions: groups own membership via a map keyed by group id; do NOT extract a shared list
card (the Roster is the third caller and the answer is still no); the roster kebab reuses
`LearnerActionsMenu` with a disabled Bulk actions; two passes; build Auto-generate (additive only)
and Delete (behind a confirm), but **not** autofill.

## Pre-work

- [x] **A live bug:** `revalidateCohort` revalidated `/admin/cohorts/${id}` while every link uses
      the slug, so the busted path was one nobody visits. Now the route pattern. Verified against
      the real failure: mutate, soft-navigate out and back, value persists.
- [x] `CapacityInput` moved to `components/admin/`, gaining `label` / `min` / `max`
- [x] `PickedPeopleGrid` extracted from `faculty-picker.tsx`
- [x] `Stars02` added (24-grid on the base `Icon`; at `size-5` its stroke reads 1.67, matching
      the `Icon20` glyphs beside it)
- [x] `create-cohort-dialog.tsx`'s "no other form-action dialog contains a select" corrected
- [x] Pixel-identical: Create Cohort, both toggle states, 0/2880x1602. The first attempt showed
      4024 — fixture drift between captures, not a regression; the diff's bounding box sat
      outside the modal. Retaken with fixtures reset on both sides.

## Pass 1 — data layer, `/admin/groups`, Create Group

- [x] `lib/types/groups.ts`, `lib/validation/group-options.ts` (zod-free) + `groups.ts`,
      `lib/group-display.ts`
- [x] `lib/mock/groups.ts` — 11 seeds across 5 cohorts, the membership engine, `cohortRoster`
      exported from the cohorts fixture
- [x] `app/actions/groups.ts` — `createGroup`, `cohortLearnerOptionsAction`
- [x] `app/admin/groups/page.tsx`, `group-card.tsx`, `group-discord-slot.tsx`,
      `group-member-avatars.tsx`
- [x] `create-group-dialog.tsx` (trigger-only), `learner-picker.tsx`
- [x] Sidebar href; `docs/routes.md`; `figma-mcp.md` session 8
- [x] Verified: 11 cards at 522.5; both pill fills and the Discord box exact to the comp; tab
      walk (MB → 5 named A–E, OS → its own empty state, `?cohort=bogus` → All); no focusable
      dead ends; the `<select>` survives a rejected submit; the picker caps at 8 with "+4 more";
      creating a group moves its members out of their old groups and rewrites the cohort
      detail's Homegroup column

### Found while building Pass 1 (all fixed, all measured)

- [x] A temporal dead zone: slug minting consulted `groups` from inside its own initialiser.
- [x] Seeded and created slugs used different derivations — `mastering-bitcoin-cohort-1-…` vs
      `mb-cohort-1-…`. Unified.
- [x] **The one that mattered.** `buildRoster` labels every learner "Homegroup A".."E", but only
      some buckets are seeded as real groups — so the cohort detail showed learners in
      "Homegroup D" when no such group existed. Unclaimed labels are cleared at seed time, and
      because that happens lazily, the cohort detail calls `ensureGroupsSeeded()` before
      rendering its roster. Verified from a cold start in both visit orders.
- [x] `groupRows` did an N+1 cohort lookup; joins once now.
- [x] The badge read "0 cohorts • 0 homegroups" while standing on a cohort's own tab.

## Pass 2 — Auto-generate and `/admin/groups/[id]`

- [x] `auto-generate-menu.tsx` + the two modals; the handoff verified — popover fully gone,
      dialog `:modal`, focus inside it
- [x] The generator: additive only, `ceil(unassigned/capacity)`, seeded shuffle + round-robin
      deal, "everyone is already grouped" when there is nothing to do
- [x] `app/admin/groups/[id]/page.tsx` + header / roster card / members-table adapter
- [x] Delete, behind a confirm; verified end to end — redirects to the index and the
      ex-members' Homegroup cells clear on the cohort detail
- [x] `ModalShell` gains optional `children` and `submitVariant`; Create Cohort pixel-identical
- [x] Flip the card's "View" from disabled to a `Link`

## Deliberately not done

- **Autofill** when "manually assign" is off. The banner is drawn as the comp has it; the
  behaviour is not implemented, and that is recorded rather than quietly made true.
- **`lib/mock/pathways.ts`'s own `LEARNERS`** keep hardcoded homegroups that no `Group` backs, so
  the pathway Learners tab can disagree with Groups. Pre-existing; made more visible by this
  slice.
