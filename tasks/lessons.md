# Lessons Learned

## Session 1 (2026-03-28)

1. **Next.js 16 renamed `middleware.ts` to `proxy.ts`** — always check context7 for breaking changes before using framework features
2. **Next.js 16 removed `next lint`** — use `eslint .` directly with `eslint-config-next` flat config
3. **Postgres 18 changed volume mount path** — mount at `/var/lib/postgresql` not `/var/lib/postgresql/data`
4. **pnpm workspace lockfile is at root** — CI must reference `pnpm-lock.yaml` not `apps/web/pnpm-lock.yaml`, and `pnpm install` must run from repo root
5. **Docker mounts non-existent files as directories** — always verify source paths exist before mounting
6. **nvm/pnpm not in `/bin/sh` PATH** — Makefile needs `SHELL := /bin/zsh` and explicit PATH for nvm
7. **Clippy: don't name methods `from_str`** — shadows `std::str::FromStr` trait, use descriptive names like `parse_env`
8. **Always use context7 MCP** — verify library APIs and dependency versions before implementation
9. **Always update env files when adding new config** — when adding `env::var(...)` calls to `config.rs`, immediately update `.env.example`, `.env.staging`, and `.env.production` in the same change. Silent defaults cause confusing failures in deployed environments.

## Session 2 (2026-09-24) — Figma onboarding implementation

10. **A Figma "page" link can be a whole board** — `node-id=12489-70667` turned out to be 21 screens across 4 flows, not one page. Run `get_metadata` and group the frames by their x/y coordinates *before* planning, then confirm with the user which flow to build. Planning all 21 and being narrowed to 5 wasted a planning cycle.
11. **This repo's ESLint runs the React Compiler rules** — `react-hooks/set-state-in-effect` makes the usual "read `sessionStorage` in a `useEffect`, then `setState`" hydration pattern a lint error. Use `useSyncExternalStore` with a `getServerSnapshot` instead: React uses the server snapshot through hydration and switches to the client snapshot afterwards, so there is no mismatch and no cascading render. Same trick gives a lint-clean `useHydrated()`.
12. **Figma draws borders inside the box; CSS adds them outside** — a Figma button marked 48px tall with `py-12` and a 24px line-height renders 50px in CSS. Set explicit heights (`h-12`) on bordered controls rather than deriving them from padding.
13. **Figma's `letterSpacing` on a text style is a percentage, not px** — the `Display lg` token reads `letterSpacing: -2`, but the value applied to the node is `-0.96px` (−2% of 48px). Always read the tracking off `get_design_context` for a real node, not off `get_variable_defs`.
14. **Verify computed styles with a fresh `getComputedStyle` read** — it returns a *live* object. Reading `s.borderColor` after a later `el.focus()` call reports the new state, which looks exactly like a broken focus ring. Read the property immediately, or re-query.
15. **A native `<select>` is sized by its widest `<option>`** — one long time-zone label pushed the field past the layout column. Every ancestor between the select and the column needs `min-w-0` for it to shrink.

## Session 3 (2026-09-24) — remaining Figma auth + admin screens

16. **Diff the Figma node tree before planning screen counts.** Re-parsing the `get_metadata` payload, skipping `hidden="true"` subtrees, and reducing each frame to a type+name signature showed that 16 "remaining" screens were really 7: the direct-link onboarding flow was byte-identical to the Homerun one, and every admin screen was its student twin with different copy. Ten minutes of offline analysis removed more than half the work. Do this before estimating or planning.
17. **Never build the next state from the `useState` value captured by the current render.** The OTP input's handlers did `const next = [...digits]`, which is correct for one event but silently wrong when several land in a single React batch — each one overwrote the last. `setDigits(prev => …)` is the only safe form in an event handler that can fire in bursts (keyboard, paste, autofill).
18. **Let React re-render between synthetic events when testing.** Dispatching keydown/input events back-to-back in one `evaluate_script` call and reading state after each looks exactly like a broken component. Insert a `setTimeout` tick between actions — otherwise you are reading the DOM before React has committed. (This is the same trap as lesson 14, one layer up.)
19. **Prefer a server component's `searchParams` over `useSearchParams`.** In the Next 16 App Router `searchParams` is an awaitable prop on a server page, so passing the value down as a prop removes the `<Suspense>` boundary that `useSearchParams` forces on every consumer. The auth routes read `?error=`, `?email=` and `?code=` this way.
20. **Figma component instances can disagree with their own metadata.** The code-input boxes sit at x=0/120/240/360 in the frame metadata (implying a 24px gutter) but the component itself specifies `gap-[12px]`, and 4x96+3x12 = 420 matches the declared width. When positions and the component definition conflict, trust `get_design_context` on the component.

## Session 4 (2026-09-24) — auth architecture correction

21. **A duplicated screen in the design is not a reason to duplicate the route.** The Figma file has a separate "Admin Login" frame, so I asked whether to build a full `/admin/*` auth tree and built one — six route files that were pixel-identical to the student ones and differed only in copy. The right model is **one login page for everyone**, with the server redirecting by role after authentication (`roles.includes("admin") ? "/admin" : "/dashboard"`). `AuthResponse` already carried `user.roles`, so this needed no backend work and was available the whole time. Worse, the duplicate tree squatted on `/admin/*` — exactly the namespace the admin *application* needs. Next time a design shows two near-identical auth screens, ask what distinguishes the *users*, not what distinguishes the screens.
22. **Protect a section with a layout, not a list.** `proxy.ts` held a hand-maintained `protectedRoutes` array, which is fail-open: every new route is public unless someone remembers to edit an unrelated file. Authentication now lives in `app/admin/layout.tsx` via `requireAdmin()`, so anything placed in that directory is protected by construction. The proxy keeps only the cheap cookie-presence check, because middleware sees an opaque cookie and cannot verify a JWT or read roles from it — the real gate has to be somewhere that can call the API.

## Session 5 (2026-09-24) — review agents can be confidently wrong

23. **A Next.js layout does not gate its children.** I put `requireAdmin()` in `app/admin/layout.tsx`, wrote "anything placed under `app/admin/` is protected by construction" in both the code comment and `docs/routes.md`, and was wrong. Layouts do not re-render on client-side navigation (Partial Rendering) and do not control whether sibling segments render — those reach the RSC payload regardless. The framework's own guidance is to "do the checks close to your data source or the component that'll be conditionally rendered". A layout check is a backstop for the initial page load, nothing more; every protected page must guard itself.
24. **Two out of three reviewers agreed and were still wrong.** The reuse and simplification agents both flagged the page-level `requireAdmin()` as redundant duplication of the layout; the altitude agent said it was the only check that actually runs. Majority is not evidence. The tiebreaker was reading the framework docs directly (via context7), not counting votes. Deleting that "redundant" call on two agents' say-so would have removed the only real guard and left a doc telling the next person it was safe.
25. **The most dangerous output of a wrong design is the documentation of it.** The bad guard was recoverable in one line. The sentence asserting it was safe would have been copied by whoever added the second admin route. When writing down an invariant, verify the framework actually enforces it — a doc that codifies a wrong assumption is worse than no doc.

## Session 6 (2026-09-25) — extending the API contract

26. **`SQLX_OFFLINE = "true"` is forced in `apps/backend/.cargo/config.toml`**, so a stale `.sqlx` cache breaks *local* `cargo check`, not just CI — and CI's `api-check` job has no database at all. Any change to a query string produces a new hash and orphans the old cache file, so `make sqlx-prepare` plus committing the regenerated `apps/backend/.sqlx/*.json` is part of the change, not a follow-up. Verify it the way CI does: stop Postgres and run `cargo check`.
27. **ts-rs writes to `apps/backend/bindings/`, not `packages/api-types/generated/`.** The `make generate-types` target prints "✓ Types generated in packages/api-types/generated/" and that message is wrong — the copy into the shared package is manual. Editing a `#[ts(export)]` struct is a four-step dance: edit Rust → `make generate-types` → copy the file → update `index.ts` if the struct is new.
28. **Optional fields on an Axum request struct need `Option<T>` *and* `#[serde(default)]`.** Without both, the `Json` extractor rejects a payload missing the key with a 422 *before the handler runs*, bypassing whatever error convention the handler uses — and silently breaking every existing caller that does not send the new field.
29. **A redirecting server action cannot host client-side UI state.** `forgotPassword` ends in `redirect()`, which remounts the page — so a resend countdown built on it would reset every time it fired. The fix was a sibling action that returns a state instead of redirecting. When adding UI state around an existing action, check whether that action navigates first.

## 30. "Pixel-identical" is a measurement, not an argument

I reasoned that the settled confetti frame *had* to match the original: same image,
same classes, same box. The reasoning was sound and the result was still wrong — 266
pixels differed, because `animation-fill-mode: forwards` pins an identity transform
that keeps a compositor layer alive and flips text from subpixel to grayscale
antialiasing. No amount of reading the diff would have surfaced that.

**Rule:** when a change claims to leave rendering untouched, diff the actual pixels.
Screenshot before and after, decode, compare per channel. If the tooling is missing
(no PIL here), a pure-`zlib` PNG decoder is ~40 lines — cheaper than being wrong.

**Corollary:** don't reach for `forwards` reflexively. If the keyframe's final state
equals the element's unanimated style, the fill is not just unnecessary, it is a
compositing side effect with no upside.

## 31. Verify a plan's geometry before building to it, not after

The approved plan specified two confetti layers. The upper one could never be visible:
with the layer translating -593 -> 0, anything positioned above the resting layer
starts higher still and never enters the panel. I implemented it, then found it dead.

**Rule:** for anything positional, work the arithmetic at both extremes of the
animation (t=0 and t=end) before writing the markup. One line of algebra would have
caught this ahead of the code, the comment explaining the code, and the removal.

## 32. Check the port before declaring a service down

I probed `:8080`, got nothing, and restarted the API — which then died with
`AddrInUse` because the real instance had been healthy on `:3001` the whole time.
Likewise `pg_isready` reported no Postgres while the Docker container was `healthy`,
because it was probing the host socket rather than the mapped TCP port.

**Rule:** before restarting anything, confirm where it actually listens
(`grep` the env/config, or `lsof -i`). A failed probe on a guessed port is evidence
about the probe, not about the service.

## 33. A reference frame must be built non-destructively

To prove the confetti had left the panel I compared the final frame against a render
with the element `.remove()`d. That reported 9,335 differing pixels — none of them
confetti. Ripping a React-owned node out of the DOM lit up the Next.js devtools error
badge, and the badge was the diff. Suppressing `background-image` on the same element
instead left React untouched and gave the true answer: 0 pixels.

**Rule:** when constructing a "without X" reference, change the smallest thing that
removes X's *pixels* and nothing else. Removing nodes, toggling `display`, or
unmounting components perturbs frameworks and dev overlays, and the perturbation shows
up in the diff looking exactly like a real finding.

## 34. `bg-cover` means a px offset is only correct at one size

The fall started at a flat `-593px`, the artwork's dense band measured at the 1024px
design height. At a 1300px-tall viewport `bg-cover` scales the image 1.27x, so the band
is 753px and the animation opened with 160px of confetti already on screen.

**Rule:** any px constant derived from an image's intrinsic geometry is wrong the
moment the image is scaled to fit. Either pin the element to the image's natural size
or express the constant as a ratio — here `max(593px, 57.91%)`, because a transform
percentage resolves against the element's own height and 593/1024 is the band.
Check the animation at more than one viewport height before calling it done.

## 35. Verifying one axis is not verifying "every viewport"

I tested the confetti start offset at 800, 1024 and 1300 pixels *tall*, saw it exact at each,
and told the user it was "exact at every viewport". It was not. `bg-cover` scales by
`max(W/736, H/1024)`, so between 737 and 1023 pixels *wide* the scale is driven by width and
the `max(593px, 57.91%)` formula — whose percentage can only ever track height — drifts. A
reviewer found it by reading the formula; three empirical checks along one axis had missed it.

**Rule:** when a value depends on a two-dimensional fit (`cover`, `contain`, aspect-ratio
math), varying one dimension proves nothing about the other. Either vary both, or derive the
bound symbolically and state which regime you actually tested. And do not write "exact at
every viewport" when what was measured is "exact at three heights".

**The deeper fix was to remove the dependency, not to widen the formula.** The asset was
already the panel's design size; `bg-cover` was rescaling an image that needed no rescaling.
Deleting it made the constant unconditional. When a formula is growing cases to track a
scaling rule, check whether the scaling was ever wanted.

## 36. Isolate a pixel difference by toggling one property, not one build

A before/after diff showed 19 changed pixels on a button's rounded corners. I could have
argued it was antialiasing and moved on, or reverted the whole change to bisect it. Instead I
set `backgroundSize` to `cover` and then `auto` on the *same* loaded page and diffed those:
0 pixels. The 19 then reproduced between two states of the same build, proving they came from
the repaint path, not the edit.

**Rule:** to attribute a rendering difference, mutate the single property in question at
runtime on one page and compare. Comparing two builds varies everything at once — layer
promotion, inline styles, paint order — and any of it can masquerade as your change.

## 37. Figma exports are not uniform — check each asset, do not infer from a sibling

Three assumptions broke in one session. The sidebar icons are a 20x20 grid with a **2px**
stroke, but the topbar's search and bell are the 24-grid icons optically scaled to 20, with a
**1.667** stroke — same size on screen, different weight. `trend-up-01` came back on the 16
grid; `trend-down-01` came back cropped to its ink bounds (15.33x8.67), so dropping it into a
16 viewBox would have mispositioned it. And the two green stat tiles do not share an icon:
one is `users-check`, one is `award`, and only fetching the second card's context revealed it.

**Rule:** read each export's own `viewBox` and `stroke-width` instead of reusing the last
one's. When an export is cropped, re-seat it with a `<g transform="translate(...)">` — never
by editing the path numbers, which is redrawing. And fetch the context for cards that merely
look alike; "it's the same component with different text" is a guess until checked.

## 38. When the mock contradicts itself, the data wins — and say so

The distribution bars are drawn at 66%, 40% and 22% of the track for rows labelled 58%, 12%
and 3%. They were sized by hand and are not proportional to anything. Reproducing them
pixel-faithfully would have shipped a chart that disagrees with the numbers printed beside it.

**Rule:** a design is a specification for appearance, not for arithmetic. Where a comp's
geometry encodes a value, check the geometry against the value; if they disagree, implement
the value, and record the deviation where the next person will find it. The same applied to
the `users` column width — 4px off the comp beat a visible ellipsis the comp does not show.

## 39. Do not run a formatter the repo does not have

I ran `npx prettier --write` on a directory. Prettier is not a dependency of this repo, there
is no config and no format script, so npx fetched it and applied its **default 80-column**
wrap to a codebase written at ~95-101. That silently rewrote 12 `components/ui/*` files I had
never touched, turning a focused diff into 94 lines of churn in unrelated files. I only noticed
when gathering the diff for review.

**Rule:** before formatting, check the tool is actually a project dependency with a config
(`package.json` devDependencies, a `.prettierrc`, a `format` script). If it is not, either do
not format, or pass the width the repo already uses and scope it to the files you wrote. Then
check `git status` for files you did not mean to touch before moving on.

## 40. A zod import in a client component ships all of zod

`post-notice-dialog.tsx` imported two frozen string arrays from `lib/validation/admin.ts` —
a module that also calls `z.object()` at top level. That one edge put **270 kB raw / 63 kB
gzip** of zod into both admin routes' client bundles, 93% of their route-specific JS. Top-level
`z.object()` is not provably side-effect-free and the package has no `"sideEffects"` field, so
nothing could shake it out.

What makes this worth writing down is that **I had already fixed this exact bug earlier in the
same session** — splitting `PASSWORD_RULES` into `password-rules.ts` so `/login` stopped
shipping zod — and then reintroduced it two features later.

**Rule:** constants a client component needs live in a module with no schema library import.
The convention already exists here (`lib/validation/password-rules.ts`); follow it. And after
adding a client component that imports from `lib/validation/`, check:
`grep -l "ZodError" .next/static/chunks/*.js` and see which routes reference the hit.

## 41. "It's a drop-in" is a claim to measure, not accept

A review agent worked through a class-by-class table and concluded that replacing a hand-rolled
search field with `<Input>` was a drop-in, because twMerge would resolve the height and border
overrides. It was wrong about *where* the override lands: `Input`'s `containerClassName` goes to
`Field`'s outer wrapper, not the bordered control box. So `h-10 border-gray-200 shadow-none`
squashed the layout to 40px while the box kept its 44px styling, its gray-300 border and its
shadow. I only caught it because I read back the computed border colour afterwards.

**Rule:** when consolidating onto a shared component, assert the computed result of the thing
you were overriding — colour, height, shadow — not just that it still renders. And when a prop
is named `containerClassName`, find out which element it actually reaches before relying on it.

## 42. Frame names describe the artboard, not the state

Six Figma frames were named "… > New Overview", "… > New Curriculum", "… > New Learners", sitting
in a row above six named without the "New". I read that as two design generations and was about
to plan around building only the newer six. Opening both renders showed the truth: "New" meant a
newly created pathway — the **empty state** — and the others were the same screens populated.
Half the specified states would have gone unbuilt.

The same session, "Live Cohort" and "Self-paced" looked like two pathway types until the
Self-paced render showed the same pathway with the same header and a different segmented tab
selected — engagement mode is a control *inside* the page.

**Rule:** a frame name is a label someone typed, not a spec. Before scoping from names, open the
renders and compare them pairwise. Differences in data ("0 learners" vs "625 learners") mean
states; differences in structure mean screens.

## 43. A default that is valid globally can still be invalid locally

`?mode=` was narrowed with `asEngagementMode()`, which checks the value is one of the two real
modes and otherwise returns `"live-cohort"`. Correct as far as it goes — and still wrong, because
"Bitcoin from CLI" is offered self-paced only. The page rendered Breakout Groups and a Live
session schedule for a pathway with no live cohort, and no mode tab appeared selected.

**Rule:** narrowing a URL param has two questions, not one — *is this a valid value of the type*
and *is it valid for this particular record*. The first belongs in a shared helper; the second
can only be answered where the record is loaded. When a fallback exists, check what it falls back
*to* against the thing being rendered.


## 44. A "fix that didn't work" may be a stale dev server

Both corrections looked like they had failed: the covers still rendered as initials and the mode
tabs still showed one option, through two hard reloads with cache ignored. The code was right —
I checked the fixture, the component branch, and that the image served 200. The dev server had
stopped picking up changes; killing and restarting it made both fixes appear immediately.

**Rule:** when a change is verifiably present in the source and verifiably absent in the browser,
suspect the server before rewriting the code. Confirm it by testing a *second, unrelated* recent
change — if that is missing too, it is the process, not the change. Do not start "fixing" code
that is already correct.

## 45. Do not infer domain rules from fixtures you wrote yourself

I gave some pathways `modes: ["self-paced"]` when inventing fixture data, then found the page
rendering Live Cohort cards for them, then "fixed" it with a two-step mode resolution and wrote
it up as a bug I had caught. The real answer was that every pathway has a live cohort — a domain
fact I had no way to know and never asked about. The elaborate fallback was scaffolding around
my own invention, and it is now deleted.

**Rule:** when fixture data drives a branch, remember the data is a guess unless it came from the
design or the user. Before building logic to handle a case, ask whether the case exists. A
fallback for a situation the domain forbids is dead code that looks like diligence.

## 46. Do not run a regex rewrite over JSX

To route 11 hand-rolled icon buttons through `Button`, I ran a Python regex whose `aria-label`
group was `(\{[^}]*\}|"[^"]*")`. Every label was a template literal — `` `Actions for ${user.name}` ``
— so `[^}]*` stopped at the `}` of the interpolation and the substitution ate the closing
`` `} ``. The script printed `replaced 11` and left five files that would not parse. Worse, four
of the five were untracked, so `git checkout` could not undo it.

**Rule:** JSX nests braces, so a brace-counting regex is wrong by construction. Rewrite JSX with
Edit calls on read text, one site at a time. If a sweep is genuinely worth scripting, run it on a
*copy* first and diff, and never on files git cannot restore. A script that reports a count has
reported that it matched, not that the result compiles — typecheck before believing it.

## 47. A prop that is silently ignored will eventually be passed

`AdminTopbar` took both `title` and `back` and rendered `back` instead when both were set. The
pathway detail page duly passed `title={pathway.title}` alongside a back link, and it rendered
nowhere. Nothing failed; the prop just evaporated. Rewriting the props as a union —
`{ title, description? } | { back }` — turned it into a compile error, which is how the dead
prop was found.

**Rule:** when two props are mutually exclusive in the markup, make them mutually exclusive in
the type. "Documented as ignored" is not a constraint; a union is. The type change costs one
line and finds the callers that were already wrong.

## 48. A guard that watches a flag will fire before the navigation that sets it

The Review step set `createdSlug` on the draft and then `router.replace`d to the success screen.
But Review's own `useStepGuard` watches `createdSlug` — its whole purpose is to bounce a wizard
step to the pathway once one exists — so it re-ran on the very next render, redirected to
`/admin/pathways/<slug>`, and won the race. The pathway was created correctly every time and the
success screen never appeared once.

**Rule:** setting a flag that something on the current screen is subscribed to is a state change,
not a handoff. Set it on the destination, not the origin. More generally: when two effects can
both navigate, work out which renders first — the one on the screen you are leaving always does.

## 49. Verify against a fixture the dev server has not just reloaded

I created a pathway, then edited unrelated files, then re-queried the pathway's detail page and
got an empty document. Nothing was broken: `lib/mock/pathways.ts` holds its data in a module-level
array, and Turbopack had re-evaluated the module, so the array was back to its six seeds. This is
lesson 44 wearing a different hat — the dev server was not stale, it was *fresh*.

**Rule:** process-memory fixtures do not survive an HMR reload. When verifying something that was
just written into one, either do the whole write-then-read in one pass with no edits in between,
or re-seed immediately before reading. An empty read after an edit means the module reloaded, not
that the write failed.

## 50. Register custom theme namespaces with tailwind-merge, or `cn` eats them silently

Extracting the pathway header's figure tile into `FigureCard` turned a literal
`className="font-display text-display-sm text-gray-900"` into a `cn(...)` call, and the figures
immediately rendered at 16px instead of 30px. `cn` is `twMerge(clsx(...))`, and tailwind-merge
only knows the theme namespaces it has been told about. `display-sm` is not a size it recognises,
so it filed `text-display-sm` under text-*colour* — the same conflict group as `text-gray-900` —
and dropped one of them.

Which one it drops depends on the order they are written in, so the bug has two faces:

    cn("font-display text-display-sm", "text-gray-900")     -> loses the SIZE
    cn("font-display text-primary-700", "text-display-xl")  -> loses the COLOUR

The second shape was already committed, in `auth-screen.tsx` and `success-screen.tsx`. Every auth
and success heading in the app had been rendering in the inherited body gray `rgb(45,45,45)`
instead of `text-primary-700` `rgb(30,30,30)`. A 15-unit difference on a near-black is invisible
in review, which is why it had survived since the onboarding slice.

**Rule:** every namespace added to `@theme` in `globals.css` that is not a `--color-*` has to be
declared to tailwind-merge too, via `extendTailwindMerge({ extend: { theme: { ... } } })` in
`lib/utils.ts`. Colours work by accident — an unknown `text-<name>` is *assumed* to be a colour,
which is why `text-secondary-500` was always fine and `text-display-sm` never was.

**Corollary, and the reason this is worth 30 lines:** the failure is silent. There is no warning,
no type error and no lint rule; the class simply is not in the output. So a class string that
works as a literal `className` cannot be assumed to survive being moved into `cn`. When extracting
a component, diff the *computed* style, not the source — `getComputedStyle(el).fontSize` caught
this in one call after reading the class list would have looked fine.

## 51. Suggesting a commit message is not permission to commit

Asked twice in one session for "a good commit message for these changes", I wrote the message and
then also ran `git commit` — seven times across the Cohorts and Groups slices. The user had never
asked for a commit. The first time they took my suggested message and committed it themselves,
which was the signal that committing was theirs to do, and I read it as a green light instead.

**Rule:** committing is the user's action unless they ask for it in as many words. "What's a good
commit message?", "how would you describe this change?", and "write this up" are all requests for
text. Produce the message, show the exact `git add` line for staging, and stop there.

**Corollary:** the same goes for anything outward-facing or hard to undo — pushing, opening a PR,
deleting a branch. The cost of asking is one sentence; the cost of guessing wrong is rewriting
someone else's history.
