# Figma MCP call log

Every Figma MCP server call made while implementing the onboarding and
authentication designs, in the order they were made. Kept so the work can be
re-run or audited without guessing which nodes the code came from.

- **File key:** `QKAsokur0raKDyO6QsevQN`
- **File:** 🧑🏽‍💻 Btrust Builders LMS (Copy)
- **Root node:** `12489:70667` — "Onboarding and Authentication - Students and Admins"
- **Session date:** 2026-09-24

Asset URLs returned by the server are short-lived (~7 days) and are
deliberately not recorded here; re-run the call to get fresh ones.

---

## 1. Survey

| # | Tool | Arguments | Result |
|---|---|---|---|
| 1 | `get_metadata` | `nodeId: 12489-70667` | Exceeded the inline token limit; spilled to a tool-results file and parsed with `jq`/`python`. Gave the full node tree: 21 screens, 4 flow sections, plus loose dropdown/input specimens. |
| 2 | `get_screenshot` | `nodeId: 12489-70667` | Board overview (19679×11832 → 1024×618). Confirmed the four sections. |

The 21 frames resolve to four flows, grouped by their board coordinates:

| Flow | Frames (left → right) |
|---|---|
| Student Onboarding / From Homerun (Email Link) | `12489:70678`, `71287`, `71405`, `71092`, `71205` |
| Student Onboarding / From Direct (Email) Link | `12489:70668`, `71216`, `71324`, `70688`, `71172` |
| Student Login & Forgot Password | `12489:70744`, `70818`, `70910`, `70998`, `71183` |
| All Admin Onboarding | `12489:71132`, `70781`, `70864`, `70954`, `71045`, `71194` |

## 2. Screenshots for visual reference

| # | Tool | Node | Screen |
|---|---|---|---|
| 3 | `get_screenshot` | `12489-71287` | Step 1 — Let's Complete Your Registration |
| 4 | `get_screenshot` | `12489-71405` | Step 2 — Confirm Details |
| 5 | `get_screenshot` | `12489-70910` | Password Reset (4 code boxes — see deviation below) |
| 6 | `get_screenshot` | `12489-70744` | Login |
| 7 | `get_screenshot` | `12489-71092` | Step 3 — Secure Your Account |
| 8 | `get_screenshot` | `12489-71205` | Screen 5 — Registration Complete |

## 3. Design context (structure, spacing, type)

| # | Tool | Node | What it pinned down |
|---|---|---|---|
| 9 | `get_design_context` | `12489-70678` | Welcome screen. The 736/704 split, logo at (80,64), the 64px footer, and the `Display xl` heading. |
| 10 | `get_design_context` | `12489-70744` | Login. Exact Input spec: `h-44, border #D0D5DD, radius 8, px-14, shadow-xs`; label = Inter Medium 14/20 #344054 with a 6px gap. |
| 11 | `get_variable_defs` | `12489-71287` | The full token set, including the Neutral Gray ramp the other calls only partly exposed. |
| 12 | `get_design_context` | `12489-71287` | Step 1 in full: the 40/24/16/6 gap rhythm, the uneven 404+156 first row, stepper geometry, and the #F9FAFB tint on invite-supplied fields. |
| 13 | `get_design_context` | `12489-71209` | Mis-aimed — returned the Logo instance, not the success content. |
| 14 | `get_design_context` | `12489-71210` | Success screen content: heading, supporting copy and the "Access dashboard" label. |

## 4. Asset downloads

| # | Tool | Node | Outcome |
|---|---|---|---|
| 15 | `download_assets` | `12489-70679` | Gradient right panel → `apps/frontend/public/images/onboarding-panel.png` (704×1024). `pngScale: 2` was ignored; the node is a raster fill, so it exports at 1×. Acceptable: it is a smooth gradient, which upscales without visible softness. |
| 16 | `download_assets` | `12489-70681` | Logo. Returned 4 SVGs; the 72×32 `Btrust_Builders_SVG_Logo_Black` is the wordmark → `public/brand/btrust-builders-logo.svg`. |
| 17 | `download_assets` | `12489-71208` | Confetti. Returned 20+ individual particle SVGs (truncated), so the flattened 736×1024 PNG export was used instead → `public/images/confetti.png`. |
| 18 | `download_assets` | `12489-71444` | `edit-02` pencil icon → inlined in `components/icons/index.tsx`. |
| 19 | `download_assets` | `12489-71453` | Nigeria flag specimen. Not shipped — see the flag note below. |

Icon paths (`eye-off`, `check-square`, `edit-02`) were taken from these payloads
and normalised to a 24×24 viewBox with `stroke="currentColor"` so hover,
disabled and error states inherit colour. No icon package was added.

---

## Deviations from the design, and why

| Design | Implementation | Reason |
|---|---|---|
| Password Reset shows **4** code boxes (`12489:70910`) | **6** boxes, when that screen is built | The backend issues a 6-digit code (`POST /auth/forgot-password/verify`). Not yet implemented — that screen is in a later flow. |
| Country select shows a circular flag SVG | Flag **emoji** derived from the ISO 3166 alpha-2 code | Shipping ~250 accurate flag SVGs was not possible, and hand-drawing a subset would mean shipping wrong flags. Known limitation: Chrome on Windows renders the two country letters instead. |
| Footer reads "© Btrust 2026" | `new Date().getFullYear()` | It is a footer; hardcoding the year guarantees it goes stale. |
| `Display lg` token says `letterSpacing: -2` | `-0.96px` | Figma reports that value as a **percentage**; the applied value on the node is `-0.96px` (−2% of 48px). Same for `Display xl` at `-1.2px`. |
| No self-serve signup screen exists in this flow | Existing `/register` left untouched | Out of scope for this slice. |

---

# Session 2 — the remaining 16 screens

## 5. Structural diff (no MCP calls — offline analysis)

The `get_metadata` payload from call 1 was re-parsed, **skipping every
`hidden="true"` subtree**, and each frame reduced to a tree of node
type + name. Comparing those signatures collapsed 16 screens into 7:

| Comparison | Result |
|---|---|
| Flow B (direct link), all 5 vs Flow A | Identical. B4's extra nodes are a hidden variant. |
| Admin forgot / code / new-password / done vs student | Identical. |
| Admin login vs student login | Identical but for the heading text. |
| Admin "Set Your Password" vs onboarding step 3 | Identical minus the stepper and Back button. |

This is the single highest-value step of the session — it turned "build 16
screens" into "build 7 and parameterise the copy".

## 6. Screenshots

| # | Tool | Node | Screen |
|---|---|---|---|
| 20 | `get_screenshot` | `12489-70998` | Set New Password |
| 21 | `get_screenshot` | `12489-70818` | Forgot Password? |
| 22 | `get_screenshot` | `12489-71132` | Admin Set Your Password |
| 23 | `get_screenshot` | `12489-71183` | All Done! |

## 7. Design context

| # | Tool | Node | What it pinned down |
|---|---|---|---|
| 24 | `get_design_context` | `12489-70672` | Direct-link welcome copy — it drops the "You've been accepted into…" sentence the Homerun variant carries. |
| 25 | `get_design_context` | `12489-70949` | The code input in full: 96x96 boxes, **12px** gutter, 8px radius, `#D0D5DD` empty / `#737373` filled border, a 4px `#B9B9B9` focus ring, Figtree Medium 60/72 digits, and the resend line. |

Call 25 also surfaced two brand tokens the earlier screens never used, now in
`globals.css`: **Brand/Primary/100 `#B9B9B9`** and **Brand/Primary/300 `#737373`**.

## Deviations added this session

| Design | Implementation | Reason |
|---|---|---|
| Code screen has **4** boxes at 96x96 | **6** boxes at 86x86, same 12px gutter, digits scaled 60px → 54px | The backend issues a 6-digit code. Six 96px boxes need 636px; the column is 576px. The box-to-type ratio is preserved. |
| Login field labelled "Re-type Password" | "Password" | Copy slip — it is a sign-in screen with a single password field. |
| "Didnt recieve the email?" | "Didn't receive the email?" | Two typos. |
| Admin screens are distinct frames | Distinct `/admin/*` routes, shared form components | The frames are pixel-identical to the student ones; only copy differs. |

## Still not implemented

Nothing — all 21 screens are built. Flow B (direct link) required no new
screens: it is the same wizard entered without invite parameters.

---

# Session 2 — Super Admin Dashboard (2026-09-25)

Implementing the first two admin screens. Same file key,
`QKAsokur0raKDyO6QsevQN`; different section.

- **Root node:** `12489:71502` — "Super Admin Dashboard" (a 45113x16116 board of 102 frames)
- **Implemented:** `12489:71503` "Admin Dashboard > Dashboard" -> `/admin`,
  and `12489:72115` "Admin Dashboard > Users" -> `/admin/users`

## 1. Survey

| # | Tool | Node | Result |
|---|---|---|---|
| 1 | `get_metadata` | `12489-71502` | 3.05M chars — over the inline limit, spilled to a tool-results file and parsed with python. 102 top-level frames; the two target screens plus Pathways, Cohorts, Groups, Notices, Analytics, Integrations and their sub-flows. |
| 2 | `get_screenshot` | `12489-71503` | Dashboard, 1440x1574. |
| 3 | `get_screenshot` | `12489-72115` | Users, 1440x1121. |
| 4 | `get_variable_defs` | `12489-71503` | The palette. Confirmed existing Brand/Neutral tokens and produced the new ones: Primary 25/50/800/950, Secondary 25/800, Accent 25, Gray 100/900, and the Green/Red/Yellow ramps. |

Layout read off the metadata rather than measured by eye: both frames are a
**265px sidebar + 1175px body**, the body padded 32px, giving the **1111px**
content column both screens are built on.

## 2. Components

| # | Tool | Node | What it gave |
|---|---|---|---|
| 5 | `get_design_context` | `12489-71504` | The whole sidebar: groups, item padding (`px-3 py-2`, 6px radius), `#243256` active fill, the two badge styles, the account block. 13 named icon URLs. |
| 6 | `get_design_context` | `12489-71753` | Topbar. 30px Figtree title, the yellow attention pill, the 353px search, the bell, the Post Notice button (40px, not the 48px auth button). |
| 7 | `get_design_context` | `12489-71766` | KPI tile — 40px tinted icon chip, 30px figure, trend delta, caption. |
| 8 | `get_design_context` | `12489-71771` | Alert tile — a different layout: 28px icon leads the heading, caption inline with the figure. |
| 9 | `get_design_context` | `12489-71767` | Active Cohorts tile — caught that this one uses `users-check`, not the award icon the other green tile suggested. |
| 10 | `get_design_context` | `12489-71653` | Students Distribution — 8px bars, `#F2F4F7` track, `#4964AD` fill. |
| 11 | `get_design_context` | `12489-72120` | User Directory header — title, count badge, Bulk actions / Invite users, search + Filter row. |
| 12 | `get_design_context` | `12489-72191` | The Role column, which is where the four role-pill palettes came from, including a purple that is not in the Figma variable set. |
| 13 | `download_assets` | `12489-71504` | Truncated at 20 SVGs and returns them unnamed, so the **named** URLs from call 5 were used instead. |
| 14 | `download_assets` | `12489-71769` | Used only to find `trend-down-01`, which is exported cropped to its ink bounds rather than on the 16 grid. |

## Deviations added this session

| Design | Implementation | Reason |
|---|---|---|
| SVG icons referenced as files | Inlined as React components in `components/icons/` | The sidebar icons must recolour on hover and when active, which `<img>` cannot do. Paths are copied verbatim, not redrawn. Matches the eight existing icons. |
| Photographic avatars | Initials on a tinted disc | `users` has no avatar column and nothing uploads one. Committing the designer's stock portraits would dress fixtures up as real people. `Avatar` takes `src` for when there is one. |
| Circular flag images | The existing emoji `Flag` component | Already the project's answer for exactly this, on the onboarding Confirm card. |
| Distribution bars drawn at 66% / 40% / 22% for labels reading 58% / 12% / 3% | Bars driven by the stated percentage | The drawn widths do not match their own labels; copying them would draw a chart contradicting the numbers printed beside it. |
| "Accross 6 pathways", "all users on of the platform" | "Across…", "all users on the platform" | Typos, handled as in session 1. |
| Ten more sidebar destinations | Rendered as drawn, but not links and not focusable | Their pages do not exist; linking them would produce ten 404s and ten dead tab stops. |
| User column 308px | 312px, with Pathway at 305px | At exactly 308 the longest fixture email ellipsises, which the design does not show. Pathway had the slack. |
| `dots-vertical` row-action glyph | Drawn as three filled circles | The only icon not taken from an export — it was not in the assets returned for the nodes fetched, and three dots carry no detail to lose. |

## 3. Modals

| # | Tool | Node | What it gave |
|---|---|---|---|
| 15 | `get_screenshot` | `12489-72080` | Modal - Post notice - Base form, 458x714. |
| 16 | `get_screenshot` | `12489-92062` | Modal - Invite users - Mutiple users, 458x826. |
| 17 | `get_design_context` | `12489-72080` | Shared modal chrome: 24px padding, 12px radius, Shadow/xl, the 48px disc ringed 8px in Secondary/25, 20/30 title over 14/20 description, two rules, and a 44px-button footer. Plus the Title input, the Type chips and the 154px message textarea. |
| 18 | `get_design_context` | `12489-92062` | The same chrome around the email token field (180px, chips at `pl-10 pr-6`), the six Role chips and the custom-message textarea. |

Both modals produced two brand tokens the screens had not used: **Brand/Secondary/50
`#DBE0EF`** and **Brand/Secondary/600 `#3D5390`**, plus **Shadow/xl**.

## Deviations added for the modals

| Design | Implementation | Reason |
|---|---|---|
| Every Type and Role chip drawn identically tinted, with no selected state anywhere | Tint kept as the resting state; the selected chip gains a `secondary-500` border and `secondary-600` label | Both fields are single-select, so a selected state has to exist. Keeping the comp's tint as the default means a freshly opened modal is pixel-faithful and the selection is purely additive. Confirmed with the user. |
| "Broadcast to learnes and staff." | "…learners and staff." | Typo. |
| Audience field | Rendered as drawn, inert | Needs the cohort/pathway/role list behind the separate "Audience search dropdown" frame (`12489:92444`), which does not exist. The action accepts and ignores the value. |
| Publish / Send invite | Validate, then write to the in-memory fixtures | No notices table and no invite endpoint. See `lib/mock/admin.ts`. |

## Not implemented from this section

Everything else on the board: Pathways, Cohorts, Groups, Notices & Events, Analytics,
Integrations, the Audience search dropdown, and the bulk-action and row-action dropdowns.
The nav items for them exist but are inert.

---

# Session 3 — Pathways: index + detail (2026-09-25)

Same file key. 13 of the 22 Pathways frames; the Create wizard and Content Editor are not built.

| # | Tool | Node | What it gave |
|---|---|---|---|
| 19 | `get_screenshot` | `12489-72289` | Academy Pathways index. |
| 20 | `get_screenshot` | `12489-81233` | Live Cohort Overview, **empty** state. |
| 21 | `get_screenshot` | `12489-80605` | Live Cohort Overview, populated — the pair that showed "New …" means empty, not a redesign. |
| 22 | `get_screenshot` | `12489-87994` | Curriculum: week accordion, locked/published pills, item rows. |
| 23 | `get_screenshot` | `12489-90216` | Learners: the users table with Date enrolled / Progress / Homegroup. |
| 24 | `get_screenshot` | `12489-75196` | Self-paced Overview — which is what revealed that engagement mode is an in-page switch. |
| 25 | `get_design_context` | `12489-72292` | The index body: card header identical to the User Directory's, and the 524x182 pathway card. |

Two readings the frame names hide, both settled by comparing renders rather than trusting titles:

- **"New Overview/Curriculum/Learners" are the empty states**, not a second design generation.
  Discarding them as superseded would have dropped half the specified states.
- **Engagement mode is a segmented control inside the page**, not a property of a pathway.
  "Mastering Bitcoin" is offered in both modes and the switch changes the alert row and the tab
  contents — Live Cohort gets Breakout Groups, Faculty and Live sessions; Self-paced gets
  Eligibility Requirements and a Pacing guide.

## Deviations added this session

| Design | Implementation | Reason |
|---|---|---|
| — | The six designer covers, re-encoded to WebP under `public/images/pathways/` and named after the pathway slug | Implemented as drawn. Initially built as tinted initials and corrected on the user's instruction. Pulled per-card via `download_assets` on each of 12489:72341/72342/72344/72345/72347/72348 rather than in bulk, so each photo is provably the right pathway's. 250 kB of JPEG -> 100 kB of WebP. A pathway with no artwork still falls back to initials. |
| Curriculum item drag handles | Rendered, not draggable | Reordering needs a backend and a drag-and-drop dependency the project does not have. |
| Index card level "Beginner" for Mastering Bitcoin | "Intermediate" | The detail header draws Intermediate for the same pathway; one value has to win and the detail screen is the more specific one. |
| Create pathway / Add week / Add items / Add content / Edit | Rendered, `disabled` | The wizard and editor are later slices. Follows the rule in `admin-topbar.tsx`. |

## Still not implemented

Create Pathway (5 frames: Details, Curriculum, Lectures, Review & Publish, Success) and the
Content Editor (4 frames), plus the bulk-action, add-content and row "more" dropdown frames.

---

# Session 3 — Create Pathway wizard (2026-09-25)

Same file key, `QKAsokur0raKDyO6QsevQN`. The **Admin Dashboard > Pathways > Create Pathway**
section holds 9 frames; this session built 5 of them. The 4 Content Editor frames are a
Notion-style block editor (7 block types, inline rich-text marks, Edit/Preview, autosave) and are
their own slice.

| Step | Node | Screen |
|---|---|---|
| 1 | `12489:81764` | Details |
| 2 | `12489:82037` | Curriculum |
| 3 | `12489:82553` | Lectures |
| 4 | `12489:83972` | Review & Publish |
| — | `12489:85174` | Success |
| — | `12489:85295` / `85391` / `85667` / `86038` | Content Editor — **not built** |

## 1. Survey

| # | Tool | Node | Result |
|---|---|---|---|
| 1 | `get_metadata` | `12489-71502` | 3.05M chars, spilled to a tool-results file and parsed with python. Regex over the frame names found the whole Create Pathway section — the node ids above. |
| 2–6 | `get_screenshot` | the 5 frames | Downloaded to the scratchpad as `cp1-details.png` … `cp5-success.png` and used as the visual target throughout. |
| 7 | `get_screenshot` | `12489-85391` | Content Editor, to size the deferral. It is a block editor, not a form — confirmed out of scope. |

## 2. Specs

| # | Tool | Node | What it pinned down |
|---|---|---|---|
| 8 | `get_variable_defs` | `12489-81764` | The wizard's tokens. Three were new: **Brand/Secondary/700 `#314373`** (current step label), the **4px `#E9EFFF` ring** on the current step marker (added as `--color-secondary-100`), and **Display xs/Semibold** Figtree 24/32 for the "Create Pathway" heading. |
| 9 | `get_design_context` | `12489-81764` | 78k chars, spilled and parsed. The card: `w-1111 rounded-8 border #F2F4F7`, a rule at x=235, the rail at `left-23 top-31 w-188`, the form column at `left-275 top-33 w-647`. The stepper's three marker states. Card headers as 18/28 `#101828` over 14/20 `#475467`. The Level/Duration row as two equal columns. The dropzone's copy and geometry. |
| 10 | `get_variable_defs` | `12489-85174` | The success screen. **Display md/Semibold** Figtree 36/44 at −2% — the heading is a size down from the auth success screen's Display xl, which is why `SuccessScreen` gained a `compact` prop rather than being copied. |
| 11 | `download_assets` | `12154-146280` | The dropzone. 13 unnamed SVGs; the 18.33-box one is `upload-cloud-02`. |
| 12 | `download_assets` | `12489-82101` | A completed step marker — a 24px `#4964AD` ring with a **filled** tick. The ring is a CSS border here, so only the tick became the `Check` icon. |

## Deviations added this session

| Design | Implementation | Reason |
|---|---|---|
| Cover dropzone is interactive | Rendered as drawn, inert, `aria-hidden` | There is no upload endpoint and no file storage anywhere in the repo. Follows the rule in `admin-topbar.tsx`; `PathwayCover`'s initials tile is what a coverless pathway shows. Confirmed with the user. |
| Description placeholder "Write your announcement…" | "Write a short description…" | The Post Notice modal's placeholder left behind on a pathway field. |
| "Upload thumbnail image that makes" | "Upload a thumbnail image for this pathway" | The comp's sentence is cut off mid-clause. |
| "Set availablity … after enrollment" | "Set availability … after enrolment" | Typo, and the rest of the app spells it "enrolment". |
| Lectures frame labels its first two weeks `W.02` | Positional `W.01`, `W.02`, … | A duplicate in the comp. Labels are derived from array position so reordering renumbers them. |
| Selected chip carries an X to deselect | No X | The chips are a radiogroup — exactly one engagement mode, exactly one publish timing — so deselecting would leave nothing chosen. The X looks like a leftover from a multi-select component. |
| Publish-by chips have no label | Labelled "Publish by" | A radiogroup needs an accessible name. Visible rather than `sr-only`, since the group otherwise reads as two loose buttons. |
| Confetti spans the success card | The existing 736px artwork, centred and clipped by the card | Shipping a second confetti export for one screen is not worth it. |
| Drag handles are decorative elsewhere in the app | Real reordering here | The wizard's draft is client-side, so reordering needs no backend. Keyboard (↑/↓ with a live-region announcement) plus HTML5 drag. Confirmed with the user. |
| `Icon` assets referenced as files | `Check` and `UploadCloud` inlined | Same documented deviation as the other 40 icons — they must recolour, which an `<img>` cannot do. Path data copied from the export, not redrawn. |

---

# Session 4 — Pathway Details menus (2026-09-25)

Same file key. The four "Pathway Details" captions on the board
(`12489:92479`, `92481`, `92483`, `92487`) are **canvas labels, not frames** —
they group the twelve detail frames already built in session 3, plus fifteen
dropdown-menu frames that were not. This session built the menus. The fifth
caption, `Pathway Details > Add Content > Content Editor` (`12489:92485`), groups
the four Content Editor frames and is the next slice.

## 1. Finding the menus

| # | Tool | Node | Result |
|---|---|---|---|
| 1 | `get_metadata` | `12489-71502` | Re-parsed the cached 3.05M-char dump. Regexing frame names for the caption text found them as `<text>` nodes; clustering the board's 100 top-level frames by the captions' coordinates mapped each caption to the frames beneath it. |
| 2–10 | `get_screenshot` | `92372` `92219` `92313` `92334` `92189` `92350` `92129` `86411` `92362` | The nine distinct menus. Tiled into one sheet with a small pure-Python PNG compositor so all nine could be read in a single pass rather than nine. |
| 11 | `get_variable_defs` | `12489-92334` | The menu tokens. All existed except **Shadow/lg** — two layers, `0 4px 6px -2px #00000008` over `0 12px 16px -4px #00000014`. Added as `--shadow-lg`; Tailwind v4's stock `shadow-lg` is a different ramp. |
| 12 | `download_assets` | `12489-92372` | `copy-01`, exported cropped to a 22×22 ink box. Offset +1 to recover the 24 grid. |
| 13 | `download_assets` | `12489-92219` | `send-01`, cropped to 15.33. Offset +2.33 to centre it on the 20 grid. |

Both glyphs were normalised with a small script rather than by eye, and the
result checked for symmetry on its grid — `copy-01` spans 2→22 of 24,
`send-01` spans 3.33→16.66 of 20.

## Deviations added this session

| Design | Implementation | Reason |
|---|---|---|
| "View profile" is a normal menu item | Rendered disabled | There is no `/admin/users/[id]` route to view. |
| "Preview lecture" is a normal item | Rendered disabled | Previewing a lecture renders its content, which is the Content Editor slice. |
| "Edit week" / "Edit lecture" are normal items | Rendered disabled | Editing happens in the Create wizard; there is no edit-in-place surface on the detail screen. |
| "Shedule publish date" [sic] is a normal item | Rendered disabled | Needs a date dialog that does not exist. The typo is the comp's. |
| The publish menu hangs off the "Unpublished" switch | A sibling caret button beside the switch | A control cannot be both `role="switch"` and `aria-haspopup="menu"`; the roles are mutually exclusive and clicking the switch's label would do both. **Worth raising with the designer** — a switch *and* an "Instant publish" item are two routes to one outcome. |
| "Discusion questions" | Kept as drawn | Deliberately not corrected: it is a data value the menu inserts as an item title, and silently differing from the comp would be worse than the typo. Flagged instead. |
| Bulk actions menu | Not built | Three of its four items need dialogs or file generation that do not exist, and the fourth needs the learners table's selection state lifted into a provider spanning two pages. Left as the disabled button it already was. |
| Menu panels as ordinary absolutely-positioned elements | Native Popover API, top layer | Not a preference. A menu here has three clipping ancestors — `table.tsx`'s `overflow-x-auto`, the card's `overflow-hidden`, and the content column's scroll box. Measured: the learner-row menu renders 92px past the scroller's bottom edge, which only the top layer permits. |

---

# Session 5 — Content Editor (2026-09-25)

The four frames under `Pathway Details > Add Content > Content Editor`:
`12489:85295` (empty), `85391` (all block kinds), `85667` (one block, edit),
`86038` (the same, preview).

| # | Tool | Node | What it gave |
|---|---|---|---|
| 1 | `get_screenshot` | `85295` | The empty state: Back, a "Pathway Name / Week Title" breadcrumb, the item title and description, a Saved dot, an Edit\|Preview switch, Publish, and a centred column with "Click the + button to add your first block". |
| 2 | `get_screenshot` | `85667` | 1440×3183, so fetched at full width and cropped with a local PNG compositor rather than read at a scale where the text vanishes. Gave the per-block gutter (+ / drag / ×), the always-visible per-block toolbar, and the 546px content column with a ~50px gutter to its left. |
| 3 | `download_assets` | `86025` | The bulleted-list glyph, cropped to 20×16; offset +2x/+4y back onto the 24 grid. |
| 4 | `download_assets` | `86019` | The add-block rail. Confirmed the rail is mostly **typographic** — "H", "P", "IMG", "DOC", "URL", "</>" are text on a blue square — with only the video chip carrying a glyph. That one was cropped to 16.2×20.3 and offset onto the 24 grid. |

## Deviations added this session

| Design | Implementation | Reason |
|---|---|---|
| Text blocks render formatted **while editing**, with a toolbar above each | Markdown source while editing; formatted under Preview | Agreed with the user. WYSIWYG means either a ~100–200 kB editor dependency or hand-rolled contenteditable emitting HTML that then needs sanitising. This repo has no UI dependency and no sanitiser, and the comp's own Edit\|Preview switch is exactly the markdown affordance. |
| Image and document blocks are upload dropzones | Dropzone drawn and disabled, with a URL field beneath that works | Agreed with the user. No upload endpoint, no storage; the comp already has a URL-based media block ("Paste a video url"), so this stays in its vocabulary. |
| A numbered-list glyph in the toolbar | A "1." text button | The glyph is not in any exported asset for these frames, and the file's rule is to copy path data rather than draw it. "1." is also the syntax the button inserts. |
| Syntax-highlighted code block | Plain monospace on the dark panel, with the language selector wired | No highlighter in the repo or the lockfile; adding one is a dependency decision of its own. The language is stored, so highlighting is a later change with no data migration. |
| "Publish" on a lecture | Drawn, disabled | Nothing to publish against — `publishPathway` exists for a pathway, but a lecture has no published state on `WeekItem`. |

---

# Session 6 — menu glyphs and the Bulk actions menu (2026-09-25)

Follow-up fixes. `download_assets` kept truncating at 20 SVGs on these nodes because the dropdown
frames overlap the page behind them, so their subtree pulls in page chrome. **`get_design_context`
was the right tool** — it returns *named* assets (`imgDiscord`, `imgDownload01`, …) plus the
component descriptions, which identified every glyph unambiguously.

| # | Tool | Node | What it gave |
|---|---|---|---|
| 1 | `get_design_context` | `12489-92129` | External Links: `discord`, `video-recorder`, `link-03`. Also the exact item spec — **16px** icons, **12px** gap, `px-16 py-10`, 14/20 gray-700, panel `w-213 border-#EAECF0 rounded-8` + Shadow/lg. |
| 2 | `get_design_context` | `12489-92313` | Bulk actions: `book-open-01`, `users-right`, `download-01`, `trash-04`, and **two** dividers — after Change role and after Export data. Panel 280. |
| 3 | `get_design_context` | `12489-92189` | Add items: `file-02`, `annotation-question`, `gaming-pad-02`, `dotpoints-01`. Panel 213. |

Eight new icons, all 16-grid, added with `Icon16` at their native stroke widths and 2dp rounding:
`File02`, `AnnotationQuestion`, `GamingPad02`, `Dotpoints01`, `UsersRight`, `Download01`,
`Link03`, `Discord`.

**Correction to session 4:** the menu items were built with 20px icons and an 8px gap. The comp
says 16px and 12px. Fixed in the primitive.

## Deviations added this session

| Design | Implementation | Reason |
|---|---|---|
| Discord brand lockup — a gradient-filled rounded square with the mark knocked out in white | Just the mark, `currentColor` | Every other glyph in that menu is monochrome Neutral Gray/400. A gradient brand tile beside them would be the only coloured thing on the screen. |
| "Bulk actions" trigger label | "Bulk actions (2)" when rows are ticked | Ours, not the comp's. Two of the four items are only meaningful with a selection, and a menu whose items are disabled for no visible reason is worse than one that says why. |
| The segmented Live Cohort / Self-paced control has no borders | A border on the track and on the selected pill | Requested. On a gray-50 page a gray-50 track holding a white pill barely reads as buttons. Both states carry a 1px border — transparent when idle — so switching shifts nothing. |
| "Assign pathway" and "Change role" are ordinary items | Drawn with their glyphs, disabled | Each needs a value, so each needs a picker dialog that does not exist. |

---

# Session 7 — Cohorts: index + Create Cohort (2026-09-25)

Same file key. The board was surveyed in this session before implementation and **no new MCP
calls were needed for Pass 1** — the index, the card and both modal states were built from that
survey. Pass 2 (the detail screen) needs two `get_design_context` calls for the 16-grid
`user-plus` / `user-edit` glyphs on `12489-91769`; session 6 recorded that `download_assets`
truncates on these overlapping dropdown frames.

The Cohorts band sits at x = 21173 → 24569, captioned by `12489:92465`. Nine frames:

| Node | Frame | Built in Pass 1? |
|---|---|---|
| `12489:72349` | Cohorts index | yes |
| `12489:74924` | Create Cohort, no faculty | yes |
| `12489:75054` | Create Cohort, add faculty | yes |
| `12489:75184` | Faculty dropdown | yes |
| `12489:92490` | Calendar Range Selection | **no — deviation below** |
| `12489:90473` | Cohort Details | Pass 2 |
| `12489:91788` · `91769` · `91824` | Learner / bulk / faculty menus | Pass 2 |

This is NOT the "Live Cohort" engagement mode on the pathway detail screens. That is a property
of a pathway and an in-page switch; this is a separate entity with its own section.

## Deviations added this session

| Design | Implementation | Reason |
|---|---|---|
| One "Start & End Date" field opening a two-month range calendar (`12489:92490`) | Two native `<input type="date">`, labelled Start Date and End Date | **User decision.** That calendar is month grids, range state, hover preview and a keyboard grid, with no primitive here to build it on. The native inputs give the platform picker, keyboard entry and locale formatting for nothing; `end >= start` is validated server-side either way. |
| "Landuage Clubs", "Open Source Felowship" | "Language Clubs", "Open Source Fellowship" | These are *pathway* names, not cohort data — they come from `lib/data/pathways.ts`, the one vocabulary every other screen reads. Reproducing the typos would mean forking that list. |
| "SB- Cohort 1" | "SB - Cohort 1" | A cohort title *is* ours, unlike the pathway names above. The other five cards use " - ". |
| Header badge "8 cohorts • 6 pathways" over six drawn cards | The badge counts the rendered list | Lesson 38: where a comp's annotation disagrees with the data drawn beside it, implement the data. |
| Only Live and Upcoming pills exist | A gray "Completed" pill as well | Status is derived from the dates, so the interval after `endDate` is reachable the moment a cohort ends. **Raise with the designer.** |
| Dates "May 6 - Aug 6, 2026" | Fixture dates shifted to straddle the build date | That range is already past, so every seeded card would read Completed and neither drawn pill would be reachable. Literal dates, not arithmetic on `Date.now()`, so the fixtures are reproducible across HMR reloads. |
| Capacity's stacked chevrons | Native spinner suppressed, two chevron buttons in the trailing slot | No browser's `type="number"` spinner is the drawn control — Chrome's and Safari's appear only on hover and cannot be restyled. `type="number"` kept for the mobile keypad. The up arrow is `ChevronDown` rotated 180°, per `accordion.tsx`, because `components/icons/index.tsx`'s rule is that nothing in it is redrawn. |
| Faculty multi-select popover | Bespoke popover of real checkboxes on the native Popover API, **not** the `DropdownMenu` primitive | That primitive is a `role="menu"`: it closes on select, focuses the first item on open, and closes on focusout — and a search field above the list trips the last one immediately. Bending it would mean four changes to a primitive every row menu in the admin shares. |
| Faculty photographs | `Avatar` initials | The standing rule in `components/ui/avatar.tsx`: there is no avatar column and nothing uploads one, so committing the designer's stock portraits would dress mock rows up as real people. |
| Modal has a supporting line under every title | `ModalShell.description` made optional | Create Cohort draws none. |
| "View History", "Reassign", the card pencil, the dashed `+` faculty disc | Drawn, `disabled` | Each needs a screen or picker Pass 1 does not build. Per the rule in `admin-topbar.tsx`, they are rendered as drawn rather than omitted, and disabled rather than left as focusable dead ends. |
| "View" on a cohort card | Disabled until `/admin/cohorts/[id]` lands in Pass 2 | A 404 reached from a card's primary action is worse than a greyed control. One line to flip. |
| Card width 523.5 | 522.5 | Lesson 12 again: the containing `Card` has a 1px CSS border outside its box, so the content column is 1109 rather than the comp's 1111. Measured, not estimated. |

Two tokens added to `@theme`: **Yellow/600 `#CA8A04`** (the capacity bar at 100%) and **Red/300
`#FCA5A5`**. Red/300 was already *referenced* by `Button`'s `danger` variant while undeclared, so
it had been resolving to Tailwind v4's oklch; declaring it is a fix, but it repaints the wizard's
remove buttons and was pixel-checked rather than assumed.

## Pass 2 — the detail screen (same session)

| # | Tool | Node | What it gave |
|---|---|---|---|
| 20 | `get_design_context` | `12489-91769` | The bulk menu. Named assets confirmed the two new 16-grid glyphs (`users-plus`, `user-edit`) and **corrected the plan**: the panel has TWO dividers, before Export data and before Delete users, not one. The delete glyph is named `trash-04`; `Trash01` is kept, as the pathway bulk menu already ships it for the same item. |

| Design | Implementation | Reason |
|---|---|---|
| KPI tiles 209x106 | 209.4 wide (measured), 116 tall | Width is exact. The extra 10px is the caption line at the repo's own type scale; shrinking the figure would make these tiles disagree with the pathway header's, which is the thing `FigureCard` exists to prevent. |
| Header line "35 learners", KPI tile "33 out of 40" | One number everywhere, from the roster | The comp disagrees with itself. The fixture derives the roster from the cohort's `enrolled`, so the card, the header, the KPI tile and the card badge cannot drift. |
| Faculty card has a "Bulk actions" control | Drawn, `disabled`, and a button rather than a menu | The faculty tiles carry no checkbox, so there is no selection for any bulk item to act on. A menu opening onto four permanently dead items is worse than a control that reads unavailable. **Raise with the designer.** |
| "Archive" | Drawn, `disabled` | No confirmation dialog for a destructive action, and no Archived pill — a successful archive would leave the cohort rendering as Live with no way to find it again. **Raise with the designer.** |
| Assign Learners / Add Faculty / header pencil / Send Message / Reassign (both menus) | Drawn, `disabled` | Each needs a picker, an edit surface or a messaging surface that does not exist. |
| "View History" | Not rendered on the detail screen at all | It is on no specimen for this screen. Disabled-as-drawn applies to controls the design draws *here*; inventing one so it can be disabled would be inventing design. It lives on the index. |
| No empty state drawn for either card | `EmptyState` on both | A cohort with no learners is reachable — the fixtures make it so deliberately. |
| Published switch drawn as local chrome | Wired to a real fixture write | It is the one control on the screen with a complete, non-destructive mutator, so drawing a switch that lies would be a choice. Note it now behaves differently from the pathway header's, which is still local-only. |

## Two for the designer

1. **An Archived state.** The index draws "View History" and the detail screen draws "Archive",
   but there is no Archived pill and no confirmation dialog. As drawn, a successful archive would
   leave the cohort rendering as "Live" with no way to find it again.
2. **A third status.** Live and Upcoming do not cover a cohort whose end date has passed.

---

# Session 8 — Groups: Pass 1 (index + Create Group) (2026-09-25)

Same file key. The band sits at x = 25369 → 28695, caption `12489:92466` / `92467`. Seven nodes:

| Node | Frame | Built in Pass 1? |
|---|---|---|
| `12489:72409` | Groups index | yes |
| `12489:74443` / `74444` | Create Group, manual assign ON | yes |
| `12489:74577` / `74578` | Create Group, auto assign OFF | yes (the banner; see below) |
| `12489:91778` | Auto-generate menu (misnamed "Bulk action dropdown") | Pass 2 |
| `12489:74656` / `74720` | Auto-generate, specific cohort | Pass 2 |
| `12489:74790` / `74854` | Auto-generate, all cohorts | Pass 2 |
| `12489:91120` | Group Details | Pass 2 |

One MCP call this session: `get_design_context` on `11711-86590` for `stars-02`, the only new
glyph in the whole band. **Zero `@theme` additions** — every hex the band uses was already
declared, which makes this the first band that needed none, and therefore the first where
lesson 50's `extendTailwindMerge` step is genuinely a no-op rather than merely forgotten.

## Deviations added this session

| Design | Implementation | Reason |
|---|---|---|
| Frame `12489:91778` named "Bulk action dropdown" | It is the **Auto-generate** menu | A copy-paste leftover from the Cohorts board. Lesson 42: frame names describe the artboard, not the state. There is no bulk-actions menu anywhere in the Groups band. |
| Search + filter row (`72447`), four KPI tiles (`72428`-`72431`), a sixth card slot | Not built | All marked `hidden="true"` — discarded variants, not states. |
| Badge "8 cohorts • 40 homegroups" over 6 cohort tabs and 5 cards | Counts the rendered rows, scoped to the selected tab | Lesson 38. The badge is also scoped so it cannot describe a wider set than the grid beneath it; on a cohort's own tab the cohort count is that one cohort, because "0 cohorts" while standing on a cohort tab reads like the cohort is missing. |
| Pill "3/5 members" above 5 avatars | Avatars are drawn from membership, so the pill and the row cannot disagree | Lesson 38. |
| Tabs read MB-1, BC-**1**, LC-**1**, RB-1, SB-1, **OF**-1 | Driven by the live cohort fixture: MB-1, BC-2, RB-1, LC-3, OS-1, SB-1 | The comp's tab numbering contradicts the cohort titles printed on its own cards, and its "OF" abbreviates the pathway the cohort fixture calls "OS". |
| Discord handles off by one on cards D and E (`hgC`, `hgD`) | Channels are whatever the record holds | Lesson 38. |
| `edit-3` / `edit-03` | `Edit02` reused | The precedent already recorded for `trash-04` → `Trash01`. |
| Card width 523.5 | 522.5, measured | The containing `Card`'s 1px border sits outside its box, so the content column is 1109. Same correction as Session 7. |
| Pill at 12/18, toggle 44×24, card header Semibold | `Badge` 12/16, `Toggle` 36×20, `CardHeader` Medium | Three shared primitives; forking them for one screen costs more than the difference. |
| "Link Discord" drawn as an ordinary field | Optional, and the leading `#` is stripped on store | The card draws an *unlinked* variant, so a required field would make a drawn state unreachable. One canonical stored form, one render site. |
| Banner: "This autofills learners to the group" | **Rendered as drawn; the autofill is NOT implemented** | Agreed with the user. Auto-generate is the surface that fills groups, and it is the next slice. Recorded plainly rather than quietly made true. **Raise with the designer.** |
| Chips drawn as *Josh Joshua / joshj@gmail.com* and *Abdul Wahab / Developer Advocate* | Both show name + email | Learners have no role field, and both specimens are the Create **Cohort** faculty picker's people reused in a learner control. |
| Learner photographs | `Avatar` initials | The standing rule in `components/ui/avatar.tsx`. |
| Overflow disc | `+N` | There is no one person to take initials from. |
| Auto-generate, Auto-assign, View, the card pencil, the Discord link / edit / unlink controls, the dashed add disc | Drawn and `disabled` | Each needs a modal, a page or a picker the next slice builds. Unlink in particular would be a one-way door without the edit dialog to undo it. |
| — | A group with no members (SB - Cohort 1) and a cohort with no groups (OS - Cohort 1) | States the comp does not draw but the data makes reachable in one click. |
| — | Duplicate group names blocked within a cohort | Justified by the slug, not by taste: a duplicate mints `…-homegroup-a-2`, a URL that reads like a different group. |

## For the designer

- **The autofill rule.** The banner states a behaviour but no selection rule — which learners,
  in what order, up to what limit.
- **What "Link Discord" means for Auto-generate**, which creates many groups from one field.
- **Whether groups are unreachable for self-paced pathways.** The page is titled "Live Cohort
  Groups" and the card "Live Cohort Homegroups", but the cohort tab bar lists cohorts without
  indicating mode.

## Session 8, Pass 2 — Auto-generate + Group Details

No new MCP calls; the band was surveyed in Pass 1 and `stars-02` was already lifted.

| Design | Implementation | Reason |
|---|---|---|
| "Mastering Botcoin" in the detail's supporting line | "Mastering Bitcoin" | A *pathway* name, from the one vocabulary. The same call as "Landuage Clubs". |
| "Auto-generate group for all cohort", "accross all cohorts" | "…for all cohorts", "across" | Misspelling and noun agreement. Verb agreement and sentence structure left alone. |
| Detail contradicts itself four ways — header badge "3/5 members", card badge "33", 3 rows drawn, 10 pages offered | One number, from membership, in all four places | Lesson 38. |
| Table columns 286/128/125/252/139/113/68 | The repo's 280/130/140/220/160/120/61 kept | Tuned so the longest fixture email does not ellipsise; re-tuning would repaint the pathway and cohort screens for the same table. |
| `trash-03` | `Trash01` | The precedent recorded for `trash-04`. |
| The all-cohorts modal's featured disc carries `stars-02` where the rest of the band carries `folder` | Implemented as drawn | Deliberate, not a slip. Recorded so nobody normalises it later. |
| One "Link Discord" field for a run that creates many groups | Treated as a base; group *n* gets `base-<letter>` | The comp's own placeholder ends in the first group's letter, and there is no per-group edit surface, so a value landing only on the first would be a dead end. **Raise with the designer.** |
| "Capacity (Optional)" | Always submits a number, defaulted to 5 | `CapacityInput` floors an empty box to its minimum by design, so optional-as-blank is unrepresentable. |
| No Title field and no group-count field on Auto-generate | Names generated (Homegroup A, B, C…), count = `ceil(unassigned / capacity)` | As the modal's own copy says. |
| No error state for "this cohort already has groups" | Additive top-up, with a message under Select Cohort when there is nothing to place | The comp draws no error state at all. Wipe-and-regroup and filling existing groups' spare seats were both rejected: each mutates curated data with no confirmation, and neither is drawn. |
| No result state for either run | The index behind the modal is the result | Why the menu lives on the index, and why revalidating `/admin/groups` is load-bearing. **Raise with the designer.** |
| Roster header draws two buttons | A third, disabled **Bulk actions**, added | The table draws checkboxes and a select-all with nothing to act on them — the inverse of the cohort faculty card's call. |
| No empty state drawn for the Roster | `EmptyState` | A group with no members is one click away. |
| "Delete" drawn with no confirmation | **Wired**, behind a confirm with no Figma node | Unlike the cohort's Archive there is a correct place to land and nothing is stranded: `deleteGroup` clears each member's `homegroup` first. It is also the only undo for an all-cohorts run. **Raise with the designer.** |
| Menu panel drawn 8px below its trigger | Flush, as `DropdownMenu` places every other menu in the admin | Consistency with the eleven menus already shipped beats the 8px. |
| Auto-assign learners / Assign Learners / the header pencil / Filter / Search | Drawn, `disabled` | Each needs a picker or an edit surface that does not exist. Auto-assign in particular has a *plausible* wiring, which is the problem — the comp gives it no modal and no copy, so which learners and from where are unspecified. |

**One a11y fix that is ours, not the design's:** closing either Auto-generate dialog left focus on
`<body>`. `<dialog>` restores focus to whatever held it when `showModal()` ran, and that was a menu
item inside a popover which had since closed. The menu now returns focus to its trigger. No other
dialog in the admin needs this, because the others open straight from a button.
