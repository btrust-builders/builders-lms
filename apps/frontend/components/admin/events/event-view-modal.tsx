"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { AudienceChips } from "@/components/admin/audience-chips";
import { ModalPanel } from "@/components/admin/modal-panel";
import { EventTypeBadge } from "@/components/admin/events/event-type-badge";
import { Calendar } from "@/components/icons";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { TextLink } from "@/components/ui/text-link";
import {
  eventFullDateLabel,
  eventLinks,
  eventOpenerId,
  eventPlatform,
  eventTimeRangeLabel,
} from "@/lib/event-display";
import type { Event } from "@/lib/types/events";

/**
 * "Event view" — INVENTED. Sticky note 12489:92489 specifies it in prose
 * ("On click of an event in a calendar, a pop up modal displays all the
 * information of that event. Same with the details in the upcoming event")
 * and nobody drew it. Raised with the designer.
 *
 * It earns its place: this is the only surface anywhere in the band where an
 * event's location, description and capacity can be read back. Without it
 * those three are write-only — collected by a form and displayed nowhere.
 *
 * 458px, not the Schedule modal's 780. That width is for a two-column form; a
 * one-column read-back reads better at 410px of measure, and it invents no new
 * number.
 *
 * Mounted with a `key` of the event id at the call site, so moving between two
 * events remounts cleanly rather than needing an effect to reopen.
 *
 * Built on `ModalPanel` rather than `ModalShell`: this has one Close button
 * and no form, and a `ModalShell` with an optional `submitLabel` would be a
 * shell whose props are half-ignored at exactly one call site.
 */
export function EventViewModal({
  event,
  base,
  month,
}: {
  event: Event;
  /**
   * The page it closes back to, as a string — this is a client component, so
   * it builds its own link (`eventLinks`) rather than receiving a builder.
   */
  base: string;
  month: string;
}) {
  const closeHref = eventLinks(base).monthHref(month);
  const router = useRouter();
  const titleId = useId();
  const [open, setOpen] = useState(true);

  function close() {
    setOpen(false);
    router.replace(closeHref, { scroll: false });
    // `<dialog>` restores focus to whatever held it when `showModal()` ran, and
    // this modal mounts as the RESULT of a navigation — so that element may be
    // a node React has since replaced, and the restore lands on `<body>`. The
    // openers carry deterministic ids for exactly this. Same fix as the
    // Auto-generate dialogs in the Groups section.
    //
    // Two surfaces can open the same event, and when it is both upcoming and
    // in the displayed month BOTH are on the page — so the ids are scoped by
    // surface rather than colliding on one. Which of the two opened it is not
    // recoverable from here; the row is preferred because it is the earlier of
    // the two in document order, which is where focus already went.
    requestAnimationFrame(() => {
      const opener =
        document.getElementById(eventOpenerId(event.id, "row")) ??
        document.getElementById(eventOpenerId(event.id, "cell"));
      opener?.focus();
    });
  }

  const location = event.location.trim();
  const rows = [
    {
      label: "When",
      value: `${eventFullDateLabel(event.date)} · ${eventTimeRangeLabel(event.startTime, event.endTime)}`,
    },
    location && {
      label: "Where",
      value: /^https?:\/\//.test(location) ? (
        <TextLink href={location} underline>
          {eventPlatform(location).label}
        </TextLink>
      ) : (
        location
      ),
    },
    { label: "Audience", value: <AudienceChips audience={event.audience} /> },
    // `null` means "no cap", which is worth saying rather than omitting.
    {
      label: "Capacity",
      value: event.capacity === null ? "No limit" : `${event.capacity} seats`,
    },
    // Empty when the hosting account is gone.
    event.host && { label: "Host", value: event.host },
    event.description.trim() && {
      label: "Description",
      value: <span className="whitespace-pre-line">{event.description}</span>,
    },
    // `flatMap` rather than `filter`, so the empty-string branches narrow out
    // without a cast.
  ].flatMap((row) => (row ? [row] : []));

  return (
    <Dialog open={open} onClose={close} labelledBy={titleId}>
      <ModalPanel
        titleId={titleId}
        icon={Calendar}
        title={event.title}
        footer={
          <Button variant="secondary" size="md" onClick={close}>
            Close
          </Button>
        }
      >
        <EventTypeBadge type={event.type} className="max-w-none self-start" />
        <dl className="flex flex-col gap-3">
          {rows.map((row) => (
            <div key={row.label} className="flex flex-col gap-0.5">
              <dt className="text-sm text-gray-500">{row.label}</dt>
              <dd className="text-base text-gray-700">{row.value}</dd>
            </div>
          ))}
        </dl>
      </ModalPanel>
    </Dialog>
  );
}
