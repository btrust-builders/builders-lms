"use client";

/**
 * Wizard draft for the onboarding flow, held in a module-level store rather
 * than React state.
 *
 * "use client" is load-bearing, not decorative: `state` below is module-level
 * mutable state. Imported from a server component it would become a global
 * shared across concurrent requests, leaking one visitor's draft into
 * another's render. The directive makes that a build error instead.
 *
 * Why not useState + an effect: reading sessionStorage during an effect means
 * calling setState from an effect, which the React Compiler lint rules reject
 * (it causes a cascading render). An external store read through
 * `useSyncExternalStore` is the supported shape — React uses the server
 * snapshot during SSR and hydration, then switches to the client snapshot, so
 * there is no mismatch and no extra render pass to schedule by hand.
 *
 * Why not URL params: eight fields including an email address would otherwise
 * land in browser history, Referer headers and the access log.
 *
 * The password is deliberately never stored here — anything in sessionStorage
 * is readable by any script on the origin. It lives in the step 3 form's local
 * state and goes straight to the server action.
 */
const STORAGE_KEY = "btrust.onboarding.v1";

export interface OnboardingData {
  source: string;
  email: string;
  fullName: string;
  pathway: string;
  /** The pathway's title, resolved at step 1 from the catalogue so the later
      steps can name it without fetching it again. */
  pathwayTitle: string;
  engagementMode: string;
  country: string;
  /** Display name for `country`, resolved at step 1 so the Confirm step does
      not have to import the 280-entry country table into its bundle. */
  countryName: string;
  timezone: string;
  /** Display label for `timezone`, resolved at step 1 for the same reason. */
  timezoneLabel: string;
  githubHandle: string;
  discordHandle: string;
  acceptedTerms: boolean;
  /**
   * Fields that arrived from the invite link and must stay read-only for the
   * rest of the wizard. Persisted because the query string is gone once the
   * visitor navigates Back from a later step.
   */
  locked: string[];
}

export const EMPTY_ONBOARDING: OnboardingData = {
  source: "direct",
  email: "",
  fullName: "",
  pathway: "",
  pathwayTitle: "",
  engagementMode: "",
  country: "",
  countryName: "",
  timezone: "",
  timezoneLabel: "",
  githubHandle: "",
  discordHandle: "",
  acceptedTerms: false,
  locked: [],
};

const listeners = new Set<() => void>();

// Read once at module evaluation, which in the client bundle happens before
// any render — no lazy-load guard needed.
let state: OnboardingData = readStored();

function readStored(): OnboardingData {
  if (typeof window === "undefined") return EMPTY_ONBOARDING;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (raw) return { ...EMPTY_ONBOARDING, ...JSON.parse(raw) };
  } catch {
    // Private mode, blocked storage or corrupt JSON — start from defaults.
  }
  return EMPTY_ONBOARDING;
}

function persist() {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage unavailable; the draft still works for this navigation.
  }
}

function emit() {
  for (const listener of listeners) listener();
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Cached and referentially stable, as useSyncExternalStore requires. */
export function getSnapshot(): OnboardingData {
  return state;
}

export function getServerSnapshot(): OnboardingData {
  return EMPTY_ONBOARDING;
}

export function updateDraft(patch: Partial<OnboardingData>) {
  state = { ...state, ...patch };
  persist();
  emit();
}

/** Clear the draft and re-render subscribers — used when entering the wizard. */
export function resetDraft() {
  state = EMPTY_ONBOARDING;
  clearPersistedDraft();
  emit();
}

/**
 * Drop the persisted copy without touching the in-memory draft or notifying
 * subscribers. The success screen uses this to get the applicant's details out
 * of sessionStorage while still rendering them on the page it is already on.
 */
export function clearPersistedDraft() {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clean up.
  }
}
