"use client";

import { useSyncExternalStore } from "react";
import {
  ENGAGEMENT_CHOICES,
  PATHWAY_LEVELS,
  PUBLISH_TIMINGS,
  oneOf,
  type EngagementChoice,
  type PathwayLevel,
  type PublishTiming,
} from "@/lib/validation/pathway-options";

/**
 * Draft for the Create Pathway wizard, held in a module-level store rather than
 * React state — the same shape as lib/onboarding-store.ts, for the same
 * reasons, and that file's docblock is the long version.
 *
 * The short version: "use client" is load-bearing, because `state` below is
 * module-level mutable state and a server component importing it would share
 * one admin's draft with every concurrent request. `useSyncExternalStore`
 * rather than useState + an effect, because reading sessionStorage in an effect
 * means setState in an effect.
 *
 * Deliberately NOT a server-side draft in process memory: that would be shared
 * by everyone on the server, which is wrong for a half-finished form — two
 * admins would overwrite each other mid-wizard.
 *
 * Unlike the onboarding draft this one is nested — weeks own items — so the
 * mutators below are targeted rather than one `updateDraft(patch)` shallow
 * merge. Without them every call site would hand-roll its own nested spread and
 * the splice arithmetic would exist in five places.
 */
const STORAGE_KEY = "btrust.pathway-draft.v1";

/**
 * Bumped when the shape changes. A blob from an older deploy is dropped rather
 * than merged: a shallow merge over nested arrays is how you end up calling
 * `.map()` on `weeks: "x"`.
 */
const DRAFT_VERSION = 1;

export interface DraftObjective {
  id: string;
  text: string;
}

export interface DraftItem {
  id: string;
  title: string;
  description: string;
}

export interface DraftWeek {
  id: string;
  title: string;
  description: string;
  /** The "Set availablity…" switch. Off means the week publishes immediately. */
  scheduled: boolean;
  publishBy: PublishTiming;
  timezone: string;
  /**
   * Carried alongside the IANA value so the Review step can print the zone
   * without importing the 418-entry table — the same trick the onboarding
   * Confirm step uses for country and timezone.
   */
  timezoneLabel: string;
  /** yyyy-mm-dd, straight off `<input type="date">`. */
  date: string;
  /** HH:mm, straight off `<input type="time">`. */
  time: string;
  daysAfterEnrolment: string;
  items: DraftItem[];
}

export interface PathwayDraft {
  version: number;
  title: string;
  description: string;
  level: PathwayLevel | "";
  /**
   * Step 1's "Duration (weeks)", kept as a string because that is what an input
   * gives you and what survives JSON. It is NOT the length of `weeks` — the
   * design's own Review frame reads "Duration: 8 Weeks" over five curriculum
   * weeks, so the two are independent on purpose.
   */
  durationWeeks: string;
  engagement: EngagementChoice | "";
  objectives: DraftObjective[];
  weeks: DraftWeek[];
}

const newId = () => crypto.randomUUID();

export const EMPTY_DRAFT: PathwayDraft = {
  version: DRAFT_VERSION,
  title: "",
  description: "",
  level: "",
  durationWeeks: "",
  engagement: "",
  objectives: [],
  weeks: [],
};

export function emptyObjective(): DraftObjective {
  return { id: newId(), text: "" };
}

export function emptyItem(): DraftItem {
  return { id: newId(), title: "", description: "" };
}

export function emptyWeek(timezone = "", timezoneLabel = ""): DraftWeek {
  return {
    id: newId(),
    title: "",
    description: "",
    scheduled: false,
    publishBy: "date",
    timezone,
    timezoneLabel,
    date: "",
    time: "",
    daysAfterEnrolment: "",
    items: [],
  };
}

/* -------------------------------- sanitising ------------------------------- */

/**
 * sessionStorage is a string typed by nobody. A blob written by an earlier
 * deploy, or hand-edited in devtools, reaches this function, and every field it
 * gets wrong is a crash on the first render that maps over it. So this checks
 * each field rather than spreading the parsed object over the defaults — the
 * shallow merge the onboarding store uses is safe for eight scalars and is not
 * safe for `weeks[].items[]`.
 *
 * Not zod, deliberately: this module is imported by client components, and zod
 * at module scope is lesson 40.
 */
const str = (v: unknown) => (typeof v === "string" ? v : "");

const LEVEL_VALUES: readonly (PathwayLevel | "")[] = [...PATHWAY_LEVELS, ""];
const ENGAGEMENT_VALUES: readonly (EngagementChoice | "")[] = [
  ...ENGAGEMENT_CHOICES.map((c) => c.value),
  "",
];
const PUBLISH_TIMING_VALUES: readonly PublishTiming[] = PUBLISH_TIMINGS.map((t) => t.value);
const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const array = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function sanitizeObjective(raw: unknown): DraftObjective {
  const o = isRecord(raw) ? raw : {};
  return { id: str(o.id) || newId(), text: str(o.text) };
}

function sanitizeItem(raw: unknown): DraftItem {
  const o = isRecord(raw) ? raw : {};
  return { id: str(o.id) || newId(), title: str(o.title), description: str(o.description) };
}

function sanitizeWeek(raw: unknown): DraftWeek {
  const o = isRecord(raw) ? raw : {};
  return {
    id: str(o.id) || newId(),
    title: str(o.title),
    description: str(o.description),
    scheduled: o.scheduled === true,
    publishBy: oneOf(o.publishBy, PUBLISH_TIMING_VALUES, "date"),
    timezone: str(o.timezone),
    timezoneLabel: str(o.timezoneLabel),
    date: str(o.date),
    time: str(o.time),
    daysAfterEnrolment: str(o.daysAfterEnrolment),
    items: array(o.items).map(sanitizeItem),
  };
}

function sanitizeDraft(raw: unknown): PathwayDraft {
  if (!isRecord(raw) || raw.version !== DRAFT_VERSION) return EMPTY_DRAFT;
  return {
    version: DRAFT_VERSION,
    title: str(raw.title),
    description: str(raw.description),
    // Narrowed, not cast: this function's whole job is that a hand-edited blob
    // cannot put a value the UI never offered into the draft.
    level: oneOf(raw.level, LEVEL_VALUES, ""),
    durationWeeks: str(raw.durationWeeks),
    engagement: oneOf(raw.engagement, ENGAGEMENT_VALUES, ""),
    objectives: array(raw.objectives).map(sanitizeObjective),
    weeks: array(raw.weeks).map(sanitizeWeek),
  };
}

/* ---------------------------------- store ---------------------------------- */

const listeners = new Set<() => void>();

let state: PathwayDraft = readStored();

/**
 * The slug of the pathway this wizard run produced, once it has produced one.
 *
 * Deliberately NOT a field on `PathwayDraft`. The draft is what the admin
 * typed — versioned, sanitised and persisted — and this is a fact about the
 * navigation, held only for as long as the tab lives. It was briefly a draft
 * field, which meant it was written to sessionStorage and deleted again one
 * statement later.
 */
let finishedSlug: string | null = null;

export function getFinishedSlug() {
  return finishedSlug;
}

/** The cover image picked on Details, and the object URL its previews share. */
export interface DraftCover {
  file: File;
  previewUrl: string;
}

/**
 * Held in memory beside `finishedSlug` rather than on the draft: a `File`
 * cannot go through JSON, so it survives moving between steps but not a
 * reload, after which the picker is simply empty again.
 *
 * The preview URL lives here with the file, not in the components that show
 * it: Details and Review both render the same image, and a URL revoked when
 * Details unmounted would be a broken image on Review.
 */
let cover: DraftCover | null = null;

export function getCover() {
  return cover;
}

function replaceCover(next: DraftCover | null) {
  if (cover) URL.revokeObjectURL(cover.previewUrl);
  cover = next;
}

/** Hold `file` as the cover, or drop the one held. */
export function setCoverFile(file: File | null) {
  replaceCover(file ? { file, previewUrl: URL.createObjectURL(file) } : null);
  for (const listener of listeners) listener();
}

/** Subscribe to the held cover. `null` on the server, where there is no file. */
export function useCoverFile(): DraftCover | null {
  return useSyncExternalStore(subscribe, getCover, () => null);
}

/**
 * There is always at least one objective row: the design draws the first one
 * without a delete control, so it cannot be removed, and a Details step with an
 * empty list would offer nowhere to type. Seeded here rather than in
 * `EMPTY_DRAFT` because that doubles as the server snapshot, and minting an id
 * during SSR would produce a different one on the client.
 */
function withSeededObjective(draft: PathwayDraft): PathwayDraft {
  return draft.objectives.length > 0
    ? draft
    : { ...draft, objectives: [emptyObjective()] };
}

function readStored(): PathwayDraft {
  if (typeof window === "undefined") return EMPTY_DRAFT;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (raw) return withSeededObjective(sanitizeDraft(JSON.parse(raw)));
  } catch {
    // Private mode, blocked storage or corrupt JSON — start from defaults.
  }
  return withSeededObjective(EMPTY_DRAFT);
}

function commit(next: PathwayDraft) {
  state = next;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage unavailable; the draft still works for this navigation.
  }
  for (const listener of listeners) listener();
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Cached and referentially stable, as useSyncExternalStore requires. */
export function getSnapshot(): PathwayDraft {
  return state;
}

export function getServerSnapshot(): PathwayDraft {
  return EMPTY_DRAFT;
}

export function updateDraft(patch: Partial<PathwayDraft>) {
  commit({ ...state, ...patch });
}

/**
 * Called from the Create pathway button and from Cancel — the wizard's two
 * entry and exit points. Deliberately not mounted on the Details step: that is
 * the first step, not a separate entry screen the way `/onboarding` is, so
 * resetting there would wipe the draft every time someone pressed Back from
 * Curriculum.
 */
export function resetDraft() {
  finishedSlug = null;
  replaceCover(null);
  commit(withSeededObjective(EMPTY_DRAFT));
}

/**
 * The wizard is over: this run produced `slug`.
 *
 * The store owns the invariant rather than each route — a finished wizard has
 * no draft, and every step redirects to the pathway instead of showing a form.
 * Without that, Back out of the success screen lands either on a blank form or
 * on a live Create button that would make a duplicate.
 *
 * The draft is dropped from storage but left in memory, so nothing re-renders
 * into an empty form on the way out.
 */
export function finishDraft(slug: string) {
  finishedSlug = slug;
  // Uploaded (or given up on) by now: the Review step sends it before leaving.
  replaceCover(null);
  clearPersistedDraft();
  for (const listener of listeners) listener();
}

/** Drop the stored copy without disturbing the page that is already rendered. */
export function clearPersistedDraft() {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clean up.
  }
}

/* -------------------------------- mutators --------------------------------- */

/** The one place index arithmetic lives. */
function moved<T>(list: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) {
    return list.slice();
  }
  const next = list.slice();
  const [entry] = next.splice(from, 1);
  next.splice(to, 0, entry);
  return next;
}

const mapWeek = (weeks: DraftWeek[], id: string, fn: (week: DraftWeek) => DraftWeek) =>
  weeks.map((week) => (week.id === id ? fn(week) : week));

export function addObjective() {
  commit({ ...state, objectives: [...state.objectives, emptyObjective()] });
}

export function updateObjective(id: string, text: string) {
  commit({
    ...state,
    objectives: state.objectives.map((o) => (o.id === id ? { ...o, text } : o)),
  });
}

export function removeObjective(id: string) {
  commit({ ...state, objectives: state.objectives.filter((o) => o.id !== id) });
}

export function addWeek(timezone?: string, timezoneLabel?: string) {
  const week = emptyWeek(timezone, timezoneLabel);
  commit({ ...state, weeks: [...state.weeks, week] });
  return week.id;
}

export function updateWeek(id: string, patch: Partial<Omit<DraftWeek, "id" | "items">>) {
  commit({ ...state, weeks: mapWeek(state.weeks, id, (week) => ({ ...week, ...patch })) });
}

export function removeWeek(id: string) {
  commit({ ...state, weeks: state.weeks.filter((w) => w.id !== id) });
}

export function moveWeek(from: number, to: number) {
  commit({ ...state, weeks: moved(state.weeks, from, to) });
}

export function addItem(weekId: string) {
  const item = emptyItem();
  commit({
    ...state,
    weeks: mapWeek(state.weeks, weekId, (week) => ({ ...week, items: [...week.items, item] })),
  });
  return item.id;
}

export function updateItem(weekId: string, itemId: string, patch: Partial<Omit<DraftItem, "id">>) {
  commit({
    ...state,
    weeks: mapWeek(state.weeks, weekId, (week) => ({
      ...week,
      items: week.items.map((i) => (i.id === itemId ? { ...i, ...patch } : i)),
    })),
  });
}

export function removeItem(weekId: string, itemId: string) {
  commit({
    ...state,
    weeks: mapWeek(state.weeks, weekId, (week) => ({
      ...week,
      items: week.items.filter((i) => i.id !== itemId),
    })),
  });
}

export function moveItem(weekId: string, from: number, to: number) {
  commit({
    ...state,
    weeks: mapWeek(state.weeks, weekId, (week) => ({
      ...week,
      items: moved(week.items, from, to),
    })),
  });
}
