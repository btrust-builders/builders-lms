"use client";

import { oneOf } from "@/lib/options";
import { BREAKOUT_MODES, type BreakoutMode } from "@/lib/validation/live-session-options";
import type { ScheduleSessionState } from "@/app/actions/faculty";
import type { SchedulingOptionsResponse } from "@builders-lms/api-types";

/**
 * Draft for the Schedule Live Session wizard — the same module-level store as
 * `lib/pathway-draft-store.ts`, and that file's docblock is the long version
 * of why: "use client" is load-bearing (module state must never be shared
 * between requests), `useSyncExternalStore` reads it, and it lives in
 * sessionStorage so a reload keeps the half-finished session and a second tab
 * does not see it.
 *
 * What the faculty member typed and chose, as typed: times as `HH:mm`, numbers
 * as strings. The store keeps one rule itself: breakout members are always
 * among the session's learners (`setCohort` and `setOpenToAll` clear the
 * groups, `setParticipants` prunes them), so what the steps show is what is
 * sent.
 *
 * The cohort's learners, faculty and homegroups are NOT in the draft — they
 * are read from the API, once per cohort per wizard run (`schedulingOptions`).
 */
const STORAGE_KEY = "btrust.session-draft.v1";

/** Bumped when the shape changes; an older blob is dropped, not merged. */
const DRAFT_VERSION = 3;

export interface DraftAgendaItem {
  id: string;
  title: string;
  /** Minutes, as typed. */
  minutes: string;
}

export interface DraftChecklistItem {
  id: string;
  label: string;
}

export interface DraftBreakout {
  id: string;
  name: string;
  /** The homegroup it was built on, in "Use existing homegroups" mode. */
  homegroupId: string | null;
  facilitatorId: string | null;
  /** Enrolment ids. */
  members: string[];
}

export interface DraftLink {
  id: string;
  url: string;
}

export interface SessionDraft {
  version: number;
  /** The faculty account the draft belongs to; another's is discarded (`claimDraft`). */
  owner: string;
  /**
   * Minted per wizard run and sent with the publish, so a publish retried
   * after a lost response returns the session it made instead of a second.
   */
  submissionKey: string;
  /**
   * The session THIS draft published, once the API has said so. The success
   * screen closes the draft only for its own id, so an old success page
   * reopened later cannot wipe a newer draft.
   */
  publishedId: string | null;
  /** The cohort's slug, its title for the Review step, and its dates (yyyy-mm-dd), which bound the session's. */
  cohort: string;
  cohortTitle: string;
  cohortStart: string;
  cohortEnd: string;
  title: string;
  /** yyyy-mm-dd, straight off `<input type="date">`. */
  date: string;
  /** HH:mm, straight off `<input type="time">`. */
  startTime: string;
  endTime: string;
  /** IANA. Defaults to the browser's zone on the Details step. */
  timezone: string;
  location: string;
  capacity: string;
  description: string;
  agenda: DraftAgendaItem[];
  checklist: DraftChecklistItem[];
  /** "Open to everyone in the cohort"; off means `participants` only. */
  openToAll: boolean;
  /** Enrolment ids. */
  participants: string[];
  breakoutsOn: boolean;
  breakoutMode: BreakoutMode;
  /** "No. of groups", as typed. */
  groupCount: string;
  breakouts: DraftBreakout[];
  resourcesOn: boolean;
  links: DraftLink[];
}

const newId = () => crypto.randomUUID();

const EMPTY_DRAFT: SessionDraft = {
  version: DRAFT_VERSION,
  owner: "",
  submissionKey: "",
  publishedId: null,
  cohort: "",
  cohortTitle: "",
  cohortStart: "",
  cohortEnd: "",
  title: "",
  date: "",
  startTime: "",
  endTime: "",
  timezone: "",
  location: "",
  capacity: "",
  description: "",
  agenda: [],
  checklist: [],
  openToAll: true,
  participants: [],
  breakoutsOn: false,
  breakoutMode: "auto",
  groupCount: "3",
  breakouts: [],
  resourcesOn: false,
  links: [],
};

export const emptyAgendaItem = (): DraftAgendaItem => ({ id: newId(), title: "", minutes: "" });
export const emptyChecklistItem = (): DraftChecklistItem => ({ id: newId(), label: "" });
export const emptyLink = (): DraftLink => ({ id: newId(), url: "" });

/* -------------------------------- sanitising ------------------------------- */

/**
 * sessionStorage is a string typed by nobody, so each field is checked rather
 * than spread over the defaults — a blob from an older deploy, or edited in
 * devtools, must not crash the first `.map()`. Not zod: client code (lesson 40).
 */
const str = (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback);
const bool = (value: unknown, fallback: boolean) => (typeof value === "boolean" ? value : fallback);
const idOrNull = (value: unknown) => (typeof value === "string" ? value : null);
const strings = (value: unknown) =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
const rows = <T>(value: unknown, row: (raw: Record<string, unknown>) => T): T[] =>
  Array.isArray(value)
    ? value
        .filter((raw): raw is Record<string, unknown> => typeof raw === "object" && raw !== null)
        .map(row)
    : [];

function sanitizeDraft(raw: unknown): SessionDraft {
  if (typeof raw !== "object" || raw === null) return EMPTY_DRAFT;
  const d = raw as Record<string, unknown>;
  if (d.version !== DRAFT_VERSION) return EMPTY_DRAFT;
  return {
    version: DRAFT_VERSION,
    owner: str(d.owner),
    submissionKey: str(d.submissionKey),
    publishedId: idOrNull(d.publishedId),
    cohort: str(d.cohort),
    cohortTitle: str(d.cohortTitle),
    cohortStart: str(d.cohortStart),
    cohortEnd: str(d.cohortEnd),
    title: str(d.title),
    date: str(d.date),
    startTime: str(d.startTime),
    endTime: str(d.endTime),
    timezone: str(d.timezone),
    location: str(d.location),
    capacity: str(d.capacity),
    description: str(d.description),
    agenda: rows(d.agenda, (r) => ({ id: str(r.id, newId()), title: str(r.title), minutes: str(r.minutes) })),
    checklist: rows(d.checklist, (r) => ({ id: str(r.id, newId()), label: str(r.label) })),
    openToAll: bool(d.openToAll, true),
    participants: strings(d.participants),
    breakoutsOn: bool(d.breakoutsOn, false),
    breakoutMode: oneOf(d.breakoutMode, BREAKOUT_MODES, "auto"),
    groupCount: str(d.groupCount, "3"),
    breakouts: rows(d.breakouts, (r) => ({
      id: str(r.id, newId()),
      name: str(r.name),
      homegroupId: idOrNull(r.homegroupId),
      facilitatorId: idOrNull(r.facilitatorId),
      members: strings(r.members),
    })),
    resourcesOn: bool(d.resourcesOn, false),
    links: rows(d.links, (r) => ({ id: str(r.id, newId()), url: str(r.url) })),
  };
}

/* ---------------------------------- store ---------------------------------- */

const listeners = new Set<() => void>();

let state: SessionDraft = readStored();

/**
 * The session this wizard run scheduled, once it has. A fact about the
 * navigation, not the draft — held for the tab's life, never persisted — so
 * every step can send a Back press out of the success screen to the session
 * rather than to a live Publish button that would make a duplicate.
 */
let finishedId: string | null = null;

export const getFinishedId = () => finishedId;

/**
 * A publish is on its way. In memory, like `finishedId`: a reload forgets it,
 * and the draft keeps its submission key, so publishing again returns the
 * session the lost request made.
 */
let publishing = false;

export const getPublishing = () => publishing;

/**
 * The cohort options each step reads, one request per cohort — held with the
 * run rather than for the tab's life, so a new run reads a fresh roster.
 */
const optionRequests = new Map<string, Promise<SchedulingOptionsResponse | null>>();

/** The run's request for `cohort`'s options, made by `load` the first time. */
export function schedulingOptions(
  cohort: string,
  load: (cohort: string) => Promise<SchedulingOptionsResponse | null>,
) {
  let request = optionRequests.get(cohort);
  if (!request) {
    request = load(cohort).catch(() => null);
    optionRequests.set(cohort, request);
    // A failed read is not kept: the next step tries again.
    request.then((options) => options === null && optionRequests.delete(cohort));
  }
  return request;
}

function readStored(): SessionDraft {
  if (typeof window === "undefined") return EMPTY_DRAFT;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (raw) return sanitizeDraft(JSON.parse(raw));
  } catch {
    // Private mode, blocked storage or corrupt JSON — start from defaults.
  }
  return EMPTY_DRAFT;
}

function notify() {
  for (const listener of listeners) listener();
}

function commit(next: SessionDraft) {
  state = next;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage unavailable; the draft still works for this navigation.
  }
  notify();
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Cached and referentially stable, as useSyncExternalStore requires. */
export const getSnapshot = (): SessionDraft => state;
export const getServerSnapshot = (): SessionDraft => EMPTY_DRAFT;

export function updateDraft(patch: Partial<SessionDraft>) {
  commit({ ...state, ...patch });
}

/** Choose the learners; breakout members no longer among them leave their groups. */
export function setParticipants(participants: string[]) {
  const chosen = new Set(participants);
  updateDraft({
    participants,
    breakouts: state.breakouts.map((b) => ({ ...b, members: b.members.filter((m) => chosen.has(m)) })),
  });
}

/** A cohort the wizard can schedule into: its slug, title and dates. */
export interface DraftCohort {
  slug: string;
  title: string;
  startDate: string;
  endDate: string;
}

const cohortFields = (cohort: DraftCohort | null | undefined) => ({
  cohort: cohort?.slug ?? "",
  cohortTitle: cohort?.title ?? "",
  cohortStart: cohort?.startDate ?? "",
  cohortEnd: cohort?.endDate ?? "",
});

/** Choose the cohort; who and what was chosen from the old one goes. */
export function setCohort(cohort: DraftCohort | null) {
  updateDraft({ ...cohortFields(cohort), participants: [], breakouts: [] });
}

/**
 * Open to all, or not. Groups already built were dealt for the other
 * audience, so they go — pruning them would leave them empty when switching
 * to "chosen learners", whose list starts empty.
 */
export function setOpenToAll(openToAll: boolean) {
  if (openToAll === state.openToAll) return;
  updateDraft({ openToAll, participants: [], breakouts: [] });
}


/** Replace the row with `id` in one of the draft's row lists. */
export function updateRow<K extends "agenda" | "checklist" | "links" | "breakouts">(
  key: K,
  id: string,
  patch: Partial<SessionDraft[K][number]>,
) {
  const list = state[key] as { id: string }[];
  updateDraft({
    [key]: list.map((row) => (row.id === id ? { ...row, ...patch } : row)),
  } as Partial<SessionDraft>);
}

export function addRow<K extends "agenda" | "checklist" | "links">(key: K, row: SessionDraft[K][number]) {
  updateDraft({ [key]: [...state[key], row] } as Partial<SessionDraft>);
}

export function removeRow<K extends "agenda" | "checklist" | "links">(key: K, id: string) {
  const list = state[key] as { id: string }[];
  updateDraft({ [key]: list.filter((row) => row.id !== id) } as Partial<SessionDraft>);
}

/**
 * A new wizard run: from Schedule session (with the cohort it was pressed in,
 * if any) and after Cancel (`leaveWizard`). Not on the Details step, which is the first step
 * rather than an entry screen — Back from Participants must keep the draft.
 */
export function resetDraft(cohort?: DraftCohort) {
  // Not under a publish in flight: it would lose its receipt (the key would no
  // longer match), and the steps would bounce a blank draft between Review and
  // Details until it landed. Schedule session then just reopens the wizard,
  // which shows the publish and its success screen.
  if (publishing) return;
  abandoned = false;
  finishedId = null;
  optionRequests.clear();
  commit({ ...EMPTY_DRAFT, submissionKey: newId(), ...cohortFields(cohort) });
}

/** Cancel was pressed: the draft goes once the wizard has (`leaveWizard`). */
let abandoned = false;

/**
 * Cancel: drop the draft — but only once the wizard has unmounted. Reset
 * here, a step would re-render with an empty draft first, and its guard's
 * redirect to Details would overtake the way out.
 */
export function abandonDraft() {
  abandoned = true;
}

/** The wizard has unmounted; a cancelled draft goes now. */
export function leaveWizard() {
  if (!abandoned) return;
  abandoned = false;
  resetDraft();
}

/**
 * Make the draft `owner`'s: an unowned one (just reset) is claimed; another
 * account's is replaced by an empty one, unseen — the tab may have changed
 * hands since it was written.
 */
export function claimDraft(owner: string) {
  if (state.owner === owner && state.submissionKey !== "") return;
  if (state.owner === "" || state.owner === owner) {
    updateDraft({ owner, submissionKey: state.submissionKey || newId() });
    return;
  }
  finishedId = null;
  optionRequests.clear();
  commit({ ...EMPTY_DRAFT, owner, submissionKey: newId() });
}

/**
 * Save & Publish: `send` the draft once, and record the session it made here,
 * in the store, rather than in the Review page — so the receipt lands
 * whichever page is showing when the answer comes back, and every step then
 * sends the faculty member to the success screen (`useStepGuard`). Only for
 * the draft that was sent: one started afresh meanwhile is left alone.
 */
export async function publishDraft(
  send: (draft: SessionDraft) => Promise<ScheduleSessionState>,
): Promise<ScheduleSessionState> {
  if (publishing) return null;
  const sent = state;
  publishing = true;
  notify();
  try {
    const result = await send(sent);
    if (result?.ok && state.submissionKey === sent.submissionKey) {
      updateDraft({ publishedId: result.id });
    }
    return result;
  } catch {
    // The request may still have made the session; the key makes a retry safe.
    return { ok: false, error: "Could not reach the server. Try again.", path: [] };
  } finally {
    publishing = false;
    notify();
  }
}

/**
 * The wizard scheduled session `id`: the stored draft goes and every step
 * redirects to the session. The draft stays in memory, as Create Pathway's
 * does, so nothing re-renders into an empty form on the way out.
 */
export function finishDraft(id: string) {
  // Only the draft that published `id`: an older success page reopened
  // later leaves a newer draft alone.
  if (state.publishedId !== id) return;
  finishedId = id;
  optionRequests.clear();
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing stored to clear.
  }
  notify();
}
