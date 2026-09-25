"use client";

import { useRef, useState } from "react";
import { X } from "@/components/icons";
import { FieldError, describedBy } from "@/components/ui/field";
import { cn } from "@/lib/utils";

export interface TokenInputProps {
  /** One hidden input is emitted per token, so read with `getAll(name)`. */
  name: string;
  label: string;
  placeholder?: string;
  hint?: string;
  error?: string;
  tokens: string[];
  onChange: (tokens: string[]) => void;
}

/** Commit on anything a person plausibly separates addresses with. */
const SEPARATORS = /[\s,;]+/;

/**
 * Chip-per-value text field — the invite modal's Email address input
 * (Figma 12489:92076).
 *
 * The design's own hint, "Paste multiple emails for bulk invite", is the
 * requirement: pasting a column out of a spreadsheet has to work, so paste
 * splits on whitespace, commas and semicolons rather than landing as one long
 * token. Enter and comma commit while typing, and Backspace in an empty box
 * removes the last chip, which is the interaction people expect from this
 * control.
 *
 * Duplicates are dropped silently — inviting the same address twice is a slip,
 * not something worth an error message.
 */
export function TokenInput({
  name,
  label,
  placeholder,
  hint,
  error,
  tokens,
  onChange,
}: TokenInputProps) {
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const commit = (raw: string) => {
    const added = raw.split(SEPARATORS).filter(Boolean);
    if (added.length === 0) return;
    onChange([...new Set([...tokens, ...added])]);
    setDraft("");
  };

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      // Enter must not submit the form while the box holds an uncommitted
      // address — committing it is what the keypress means here.
      if (draft.trim()) {
        event.preventDefault();
        commit(draft);
      }
      return;
    }
    if (event.key === "Backspace" && draft === "" && tokens.length > 0) {
      onChange(tokens.slice(0, -1));
    }
  }

  return (
    <div className="flex w-full flex-col gap-1.5">
      <label htmlFor={name} className="text-sm font-medium text-gray-700">
        {label}
      </label>
      {/* The box is the click target for the whole field, so tapping the empty
          space beside the chips focuses the text cursor as it would in a
          plain input. */}
      <div
        onClick={() => inputRef.current?.focus()}
        className={cn(
          "flex min-h-[110px] w-full flex-wrap content-start items-center gap-2",
          "rounded-lg border bg-white px-3.5 py-2.5 shadow-xs",
          "focus-within:ring-4",
          error
            ? "border-red-500 focus-within:ring-red-500/15"
            : "border-gray-300 focus-within:border-secondary-500 focus-within:ring-secondary-500/15",
        )}
      >
        {tokens.map((token) => (
          <span
            key={token}
            className="flex items-center gap-1 rounded-2xl bg-gray-100 py-0.5 pr-1.5 pl-2.5 text-sm font-medium text-gray-700"
          >
            {token}
            <button
              type="button"
              aria-label={`Remove ${token}`}
              onClick={(event) => {
                event.stopPropagation();
                onChange(tokens.filter((t) => t !== token));
              }}
              className="rounded-full text-gray-400 hover:text-gray-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-secondary-500"
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          id={name}
          type="text"
          value={draft}
          placeholder={tokens.length === 0 ? placeholder : undefined}
          aria-describedby={describedBy(name, error)}
          aria-invalid={error ? true : undefined}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          // Blur is what saves a half-typed address: pressing Send blurs the
          // box first, so the draft becomes a chip before the form submits.
          // That is also the visible behaviour — the user sees the chip appear
          // — which is why it is the only mechanism here rather than also
          // shipping the draft as a hidden field.
          onBlur={() => commit(draft)}
          onPaste={(event) => {
            event.preventDefault();
            commit(event.clipboardData.getData("text"));
          }}
          className="min-w-[8rem] flex-1 bg-transparent text-base leading-6 text-primary-500 placeholder:text-gray-500 focus:outline-none"
        />
      </div>

      {tokens.map((token) => (
        <input key={token} type="hidden" name={name} value={token} />
      ))}

      {error ? (
        <FieldError id={name} error={error} />
      ) : hint ? (
        <p className="text-sm text-gray-400">{hint}</p>
      ) : null}
    </div>
  );
}
