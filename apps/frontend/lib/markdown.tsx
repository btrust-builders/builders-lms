import { Fragment } from "react";
import { TextLink } from "@/components/ui/text-link";
import { cn } from "@/lib/utils";

/**
 * The small markdown the content editor understands.
 *
 * Deliberately closed: bold, italic, inline code, headings, quote, link, and
 * bulleted and numbered lists. That is everything the editor's toolbar inserts
 * plus `` `code` ``, which it does not — kept because this grammar is also what
 * a learner-facing page will render, and a backtick costs nothing to support.
 *
 * The closed grammar is the whole reason there is no dependency here and no
 * sanitiser: this never renders author-supplied HTML, it walks a tiny grammar
 * and returns React elements, so there is no string of markup to trust at any
 * point. `dangerouslySetInnerHTML` appears nowhere.
 *
 * Anything else in the text is shown as typed — the honest failure mode for a
 * closed grammar, and the reason the toolbar in content-blocks.tsx and the
 * patterns here have to move together.
 */

/** `**bold**`, `_italic_`, `` `code` `` and `[text](href)`, in one pass. */
const INLINE = /(\*\*[^*]+\*\*|_[^_]+_|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g;
const LINK = /^\[([^\]]+)\]\(([^)\s]+)\)$/;

/**
 * Span-level marks only. Exported so a caller that already knows its block is a
 * heading can render the heading itself and pass just the text through here,
 * rather than re-encoding the block as `"# …"` for the parser to rediscover.
 *
 * `split` on a single-group regex alternates literal, capture, literal, … so
 * the even indices are plain text by construction and only the odd ones need
 * dispatching. Keys are indices: every result is the whole child list of one
 * parent, so they only have to be unique among themselves.
 */
export function InlineMarkdown({ text }: { text: string }) {
  return (
    <>
      {text.split(INLINE).map((part, index) => {
        if (index % 2 === 0) return <Fragment key={index}>{part}</Fragment>;
        switch (part[0]) {
          case "*":
            return <strong key={index}>{part.slice(2, -2)}</strong>;
          case "_":
            return <em key={index}>{part.slice(1, -1)}</em>;
          case "`":
            return (
              <code key={index} className="rounded bg-gray-100 px-1 py-0.5 font-mono text-[0.9em]">
                {part.slice(1, -1)}
              </code>
            );
          default: {
            const [, label, href] = LINK.exec(part)!;
            // Only http(s) — a closed grammar should not be a javascript: vector.
            return (
              <TextLink key={index} href={/^https?:\/\//.test(href) ? href : "#"} underline>
                {label}
              </TextLink>
            );
          }
        }
      })}
    </>
  );
}

/** Shared so a heading looks the same in the editor's textarea and in Preview. */
export const HEADING_CLASS = "font-display text-xl font-semibold text-gray-900";
const QUOTE_CLASS = "border-l-2 border-gray-300 pl-4 text-base text-gray-500 italic";

type ListKind = "ul" | "ol";

/** Block-level: headings, quotes, both list kinds, and paragraphs. */
export function Markdown({ text, className }: { text: string; className?: string }) {
  const lines = text.split("\n");
  const out: React.ReactNode[] = [];
  let list: { kind: ListKind; items: string[] } | null = null;

  const flushList = () => {
    if (!list) return;
    const Tag = list.kind;
    out.push(
      <Tag
        key={`list-${out.length}`}
        className={cn(
          "space-y-1 pl-5 text-base text-gray-600",
          list.kind === "ul" ? "list-disc" : "list-decimal",
        )}
      >
        {list.items.map((item, i) => (
          <li key={i}>
            <InlineMarkdown text={item} />
          </li>
        ))}
      </Tag>,
    );
    list = null;
  };

  lines.forEach((raw, index) => {
    const line = raw.trimEnd();

    const bullet = /^[-*]\s+(.*)$/.exec(line);
    const numbered = /^\d+\.\s+(.*)$/.exec(line);
    if (bullet || numbered) {
      const kind: ListKind = bullet ? "ul" : "ol";
      if (list && list.kind !== kind) flushList();
      list ??= { kind, items: [] };
      list.items.push((bullet ?? numbered)![1]);
      return;
    }
    flushList();

    if (line.trim() === "") return;

    const heading = /^(#{1,2})\s+(.*)$/.exec(line);
    if (heading) {
      const Tag = heading[1].length === 1 ? "h2" : "h3";
      out.push(
        <Tag
          key={index}
          className={Tag === "h2" ? HEADING_CLASS : "text-base font-semibold text-gray-900"}
        >
          <InlineMarkdown text={heading[2]} />
        </Tag>,
      );
      return;
    }

    const quote = /^>\s?(.*)$/.exec(line);
    if (quote) {
      out.push(
        <blockquote key={index} className={QUOTE_CLASS}>
          <InlineMarkdown text={quote[1]} />
        </blockquote>,
      );
      return;
    }

    out.push(
      <p key={index} className="text-base text-gray-600">
        <InlineMarkdown text={line} />
      </p>,
    );
  });

  flushList();
  return <div className={className}>{out}</div>;
}
