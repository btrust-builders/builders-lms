"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Counts down to zero from `seconds`, once per second.
 *
 * Each tick reads a deadline off the wall clock rather than decrementing, and
 * the effect is keyed on that deadline plus a derived `running` flag rather
 * than on the value it sets. An effect keyed on its own output would tear the
 * interval down and rebuild it every tick, and each rebuild restarts the
 * 1000ms window *after* React commits — measured at roughly two-thirds of a
 * second of overrun across a 60s countdown. Reading the clock also means a
 * backgrounded tab resyncs on return instead of losing every throttled tick.
 */
export function useCountdown(seconds: number) {
  const [deadline, setDeadline] = useState(() => Date.now() + seconds * 1000);
  const [remaining, setRemaining] = useState(seconds);
  const running = remaining > 0;

  useEffect(() => {
    // Nothing scheduled once we reach zero, so an idle countdown costs nothing.
    if (!running) return;
    const id = setInterval(
      () => setRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))),
      1000,
    );
    return () => clearInterval(id);
  }, [deadline, running]);

  // Both values move together: the deadline drives the ticks, and resetting
  // `remaining` is what flips `running` back on so the effect re-arms.
  const restart = useCallback(() => {
    setDeadline(Date.now() + seconds * 1000);
    setRemaining(seconds);
  }, [seconds]);

  return { remaining, restart, done: !running };
}

/** m:ss, for a label like "Resend in 0:47". */
export function formatCountdown(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${minutes}:${String(secs).padStart(2, "0")}`;
}
