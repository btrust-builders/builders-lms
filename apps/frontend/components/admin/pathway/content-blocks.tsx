"use client";

import { useRef } from "react";
import { Link01, ListBulleted, Play, UploadCloud } from "@/components/icons";
import { Input } from "@/components/ui/input";
import { UploadPlaceholder } from "@/components/ui/upload-placeholder";
import { Select } from "@/components/ui/select";
import { HEADING_CLASS, InlineMarkdown, Markdown } from "@/lib/markdown";
import {
  CODE_LANGUAGES,
  type Block,
  type BlockKind,
  type CodeLanguage,
} from "@/lib/types/pathways";
import { cn } from "@/lib/utils";

/**
 * Every block kind, as the editor's add-block rail lists them — this array is
 * the only way a block gets created, so it and the `Block` union are the same
 * seven kinds.
 *
 * Most are typographic in the design — "H", "P", "IMG", "DOC", "URL", "</>" are
 * set as text on a blue square, not drawn as icons — so the rail renders labels
 * and only the video block carries a glyph.
 */
export const BLOCK_KINDS: { kind: BlockKind; label: string; title: string }[] = [
  { kind: "heading", label: "H", title: "Heading" },
  { kind: "paragraph", label: "P", title: "Paragraph" },
  { kind: "image", label: "IMG", title: "Image" },
  { kind: "video", label: "▶", title: "Video" },
  { kind: "document", label: "DOC", title: "Document" },
  { kind: "link", label: "URL", title: "Link" },
  { kind: "code", label: "</>", title: "Code" },
];

export function emptyBlock(kind: BlockKind): Block {
  const id = crypto.randomUUID();
  switch (kind) {
    case "heading":
      return { id, kind, text: "" };
    case "paragraph":
      return { id, kind, text: "" };
    case "image":
      return { id, kind, url: "", alt: "" };
    case "video":
      return { id, kind, url: "" };
    case "document":
      return { id, kind, url: "", name: "" };
    case "link":
      return { id, kind, url: "" };
    case "code":
      return { id, kind, text: "", language: "Plain Text" };
  }
}

/* --------------------------------- toolbar -------------------------------- */

/**
 * Wraps or prefixes the textarea's selection with a markdown mark.
 *
 * The toolbar writes syntax rather than styling a rich document: the editor
 * stores markdown (see lib/markdown.tsx for why), so "bold" means putting `**`
 * around the selection. The caret is restored afterwards, because a toolbar
 * that loses your place is worse than no toolbar.
 */
function applyMark(
  el: HTMLTextAreaElement,
  mark: { wrap?: string; prefix?: string },
  onChange: (next: string) => void,
) {
  const { selectionStart: start, selectionEnd: end, value } = el;

  if (mark.prefix !== undefined) {
    // Line marks apply to the whole line the caret is on.
    const lineStart = value.lastIndexOf("\n", start - 1) + 1;
    const next = value.slice(0, lineStart) + mark.prefix + value.slice(lineStart);
    onChange(next);
    queueMicrotask(() =>
      el.setSelectionRange(start + mark.prefix!.length, end + mark.prefix!.length),
    );
    return;
  }

  const wrap = mark.wrap ?? "";
  const selected = value.slice(start, end) || "text";
  const next = value.slice(0, start) + wrap + selected + wrap + value.slice(end);
  onChange(next);
  queueMicrotask(() =>
    el.setSelectionRange(start + wrap.length, start + wrap.length + selected.length),
  );
}

const MARKS = [
  { key: "bold", label: "B", title: "Bold", wrap: "**", className: "font-bold" },
  { key: "italic", label: "I", title: "Italic", wrap: "_", className: "font-serif italic" },
  { key: "h1", label: "H", title: "Heading 1", prefix: "# ", className: "text-lg font-semibold" },
  { key: "h2", label: "H", title: "Heading 2", prefix: "## ", className: "text-sm font-semibold" },
  { key: "quote", label: "”", title: "Quote", prefix: "> ", className: "text-lg leading-none" },
  { key: "link", label: "", title: "Link", wrap: "", icon: Link01 },
  { key: "ul", label: "", title: "Bulleted list", prefix: "- ", icon: ListBulleted },
  // The design draws a numbered-list glyph; it is not in the exported assets, so
  // the button shows the syntax it inserts, which is also what it looks like.
  {
    key: "ol",
    label: "1.",
    title: "Numbered list",
    prefix: "1. ",
    className: "text-xs font-semibold",
  },
] as const;

function MarkToolbar({
  textareaRef,
  onChange,
}: {
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  onChange: (next: string) => void;
}) {
  return (
    <div className="flex items-center gap-1 border-b border-gray-200 pb-2">
      {MARKS.map((mark) => {
        const Icon = "icon" in mark ? mark.icon : undefined;
        return (
          <button
            key={mark.key}
            type="button"
            title={mark.title}
            aria-label={mark.title}
            onClick={() => {
              const el = textareaRef.current;
              if (!el) return;
              el.focus();
              if (mark.key === "link") {
                const { selectionStart: s, selectionEnd: e, value } = el;
                const text = value.slice(s, e) || "text";
                onChange(`${value.slice(0, s)}[${text}](https://)${value.slice(e)}`);
                return;
              }
              applyMark(
                el,
                "prefix" in mark ? { prefix: mark.prefix } : { wrap: mark.wrap },
                onChange,
              );
            }}
            className={cn(
              "flex size-8 items-center justify-center rounded text-gray-400",
              "hover:bg-gray-50 hover:text-gray-700",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500",
              "className" in mark ? mark.className : undefined,
            )}
          >
            {Icon ? <Icon className="size-5" /> : mark.label}
          </button>
        );
      })}
    </div>
  );
}

/* --------------------------------- editors -------------------------------- */

const PROSE_PLACEHOLDER: Record<string, string> = {
  heading: "Type your heading here…",
  paragraph: "Type your paragraph text here…",
};

/**
 * Everything the four media kinds differ by, in one table rather than a lookup
 * plus a separate `showDropzone` condition. Hoisted, so it is not rebuilt on
 * every keystroke in a URL field.
 */
const MEDIA = {
  image: {
    icon: UploadCloud,
    cta: "Click to add image",
    hint: "SVG, PNG, JPG or GIF",
    urlLabel: "Image URL",
    dropzone: true,
  },
  video: {
    icon: Play,
    cta: "Paste a video url",
    hint: "YouTube, Vimeo…",
    urlLabel: "Video URL",
    dropzone: false,
  },
  document: {
    icon: UploadCloud,
    cta: "Click to add document",
    hint: "PDFs, Slides, or any file",
    urlLabel: "Document URL",
    dropzone: true,
  },
  link: {
    icon: Link01,
    cta: "Paste a link",
    hint: "https://…",
    urlLabel: "Link URL",
    dropzone: false,
  },
} as const;

export function BlockEditor({
  block,
  onChange,
}: {
  block: Block;
  onChange: (next: Block) => void;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  if (block.kind === "heading" || block.kind === "paragraph") {
    return (
      <div className="flex flex-col gap-2">
        <MarkToolbar textareaRef={textareaRef} onChange={(text) => onChange({ ...block, text })} />
        <textarea
          ref={textareaRef}
          value={block.text}
          onChange={(event) => onChange({ ...block, text: event.target.value })}
          placeholder={PROSE_PLACEHOLDER[block.kind]}
          rows={block.kind === "heading" ? 1 : 3}
          className={cn(
            "w-full resize-y bg-transparent text-gray-600 outline-none placeholder:text-gray-400",
            block.kind === "heading" && HEADING_CLASS,
          )}
        />
      </div>
    );
  }

  if (block.kind === "code") {
    return (
      <div className="overflow-hidden rounded-lg bg-gray-900">
        <div className="flex items-center gap-2 px-3 pt-3">
          <Select
            aria-label="Code language"
            options={CODE_LANGUAGES.map((l) => ({ value: l, label: l }))}
            value={block.language}
            onChange={(event) =>
              onChange({ ...block, language: event.target.value as CodeLanguage })
            }
            containerClassName="w-40"
            className="text-xs text-gray-100"
          />
        </div>
        <textarea
          value={block.text}
          onChange={(event) => onChange({ ...block, text: event.target.value })}
          rows={5}
          spellCheck={false}
          aria-label={`${block.language} code`}
          className="w-full resize-y bg-transparent px-3 py-3 font-mono text-sm text-gray-100 outline-none placeholder:text-gray-500"
          placeholder="// your code"
        />
      </div>
    );
  }

  const media = MEDIA[block.kind];
  const MediaIcon = media.icon;

  return (
    <div className="flex flex-col gap-3">
      {media.dropzone && (
        // The URL field below is what makes the block usable until there is an
        // upload endpoint.
        <UploadPlaceholder icon={media.icon} cta={media.cta} hint={media.hint} />
      )}
      <Input
        type="url"
        value={block.url}
        onChange={(event) => onChange({ ...block, url: event.target.value })}
        aria-label={media.urlLabel}
        placeholder={block.kind === "video" ? "Paste a video url (Youtube, Vimeo…)" : "https://…"}
        leadingIcon={<MediaIcon className="size-5 text-gray-400" />}
      />
      {block.kind === "image" && block.url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={block.url} alt={block.alt} className="w-full rounded-lg object-cover" />
      )}
    </div>
  );
}

/* --------------------------------- preview -------------------------------- */

/** How a block reads once the author switches to Preview, or on the learner's screen. */
export function BlockView({ block }: { block: Block }) {
  switch (block.kind) {
    case "heading":
      // The kind already says it is a heading, so it renders as one directly —
      // re-encoding it as "# …" for the parser to rediscover would also hand
      // the author's own text to a block-level grammar it never opted into.
      return (
        <h2 className={HEADING_CLASS}>
          <InlineMarkdown text={block.text} />
        </h2>
      );
    case "paragraph":
      // The one kind whose text is a document rather than a line.
      return <Markdown text={block.text} className="flex flex-col gap-3" />;
    case "image":
      return block.url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={block.url} alt={block.alt} className="w-full rounded-lg object-cover" />
      ) : null;
    case "video":
      return block.url ? (
        <iframe
          src={block.url}
          title="Embedded video"
          allowFullScreen
          className="aspect-video w-full rounded-lg border border-gray-200"
        />
      ) : null;
    case "document":
    case "link":
      return block.url ? (
        <a
          href={block.url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 rounded-lg border border-gray-200 p-3 text-sm font-medium text-secondary-600 hover:bg-gray-50"
        >
          <Link01 className="size-5 shrink-0 text-gray-400" />
          <span className="truncate">
            {block.kind === "document" ? block.name || block.url : block.url}
          </span>
        </a>
      ) : null;
    case "code":
      return (
        <pre className="overflow-x-auto rounded-lg bg-gray-900 p-4">
          <code className="font-mono text-sm text-gray-100">{block.text}</code>
        </pre>
      );
  }
}
