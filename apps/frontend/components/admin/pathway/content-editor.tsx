"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { saveLectureContentAction } from "@/app/actions/pathways";
import {
  BLOCK_KINDS,
  BlockEditor,
  BlockView,
  emptyBlock,
} from "@/components/admin/pathway/content-blocks";
import { Plus, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { DragHandle, useReorder } from "@/components/ui/drag-handle";
import { TAB_VARIANTS } from "@/components/ui/tabs";
import type { Block, BlockKind, WeekItem } from "@/lib/types/pathways";
import { cn } from "@/lib/utils";

const AUTOSAVE_MS = 800;

/** One table, so the dot and the wording cannot describe different states. */
const SAVE_STATE = {
  saving: { label: "Saving…", dot: "bg-yellow-500" },
  unsaved: { label: "Unsaved", dot: "bg-gray-300" },
  saved: { label: "Saved", dot: "bg-green-500" },
  error: { label: "Couldn't save", dot: "bg-red-500" },
} as const;

export interface ContentEditorProps {
  pathwayId: string;
  item: WeekItem;
}

/**
 * The lecture content editor — Figma 12489:85295 (empty), 85391 (all block
 * kinds), 85667 / 86038 (one block, edit and preview).
 *
 * DESIGN DEVIATION, agreed with the user: the comp shows text already rendered
 * while editing, with a formatting toolbar above each block. This stores
 * markdown and shows the source while editing, and renders it under Preview —
 * which is what the comp's own Edit|Preview switch is for. The trade is
 * deliberate: a WYSIWYG surface means either a ~100-200 kB editor dependency or
 * hand-rolled contenteditable producing HTML that then needs sanitising, and
 * this repo has no UI dependencies and no sanitiser. See lib/markdown.tsx.
 *
 * Content autosaves. There is no endpoint behind it — the action writes to the
 * fixtures like everything else in this section — so "Saved" means "written to
 * the server's memory", which is the same promise the rest of the admin makes.
 */
const segmented = TAB_VARIANTS.segmented;

export function ContentEditor({ pathwayId, item }: ContentEditorProps) {
  const [blocks, setBlocks] = useState<Block[]>(item.blocks);
  const [saved, setSaved] = useState<Block[]>(item.blocks);
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [saving, startSave] = useTransition();
  const [failure, setFailure] = useState<string | null>(null);

  // At most one save in flight. `useTransition` does NOT serialize, so without
  // this a second PUT could depart while the first was still travelling — and
  // if the first landed last the server would keep the OLDER document while
  // the indicator read "Saved". Silent data loss. It could not happen while
  // this wrote to a fixture, because that write was synchronous; it became
  // reachable the moment it was a network call.
  //
  // A completed save re-runs this effect (it sets state), so edits made during
  // a flight are picked up on the next pass rather than queued — the last
  // write always wins because the queue is "whatever is current when the timer
  // fires", not a backlog of stale documents.
  const inFlight = useRef(false);

  // Derived, not tracked: every edit produces a fresh array, so identity
  // against the last-saved one is the whole answer. A second `dirty` state
  // meant every mutation had to remember to set it.
  const dirty = blocks !== saved;

  const reorder = useReorder(blocks.length, (from, to) =>
    setBlocks((list) => {
      const next = list.slice();
      next.splice(to, 0, next.splice(from, 1)[0]);
      return next;
    }),
  );

  // Autosave, debounced. `blocks` is a dependency, so each edit restarts the
  // timer with the current document and only the last one posts. Short enough
  // that the indicator means something, long enough not to post per keystroke.
  useEffect(() => {
    if (!dirty || inFlight.current) return;
    const timer = setTimeout(() => {
      // Captured, so a save that completes after a further edit marks THAT
      // document saved and not the newer one still being typed.
      const snapshot = blocks;
      inFlight.current = true;
      startSave(async () => {
        const result = await saveLectureContentAction(pathwayId, item.id, snapshot);
        inFlight.current = false;
        if (result) {
          // `dirty` stays true, so the effect re-arms and retries on the next
          // edit or the next completion. The indicator must never read
          // "Saved" over a document the server does not have.
          setFailure(result.error);
        } else {
          setFailure(null);
          setSaved(snapshot);
        }
      });
    }, AUTOSAVE_MS);
    return () => clearTimeout(timer);
  }, [dirty, blocks, saving, pathwayId, item.id]);

  // Unsaved work is real work now that "saved" means the database rather than
  // this tab's memory.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const insertAfter = (index: number, kind: BlockKind) =>
    setBlocks((list) => {
      const next = list.slice();
      next.splice(index + 1, 0, emptyBlock(kind));
      return next;
    });

  const { label: status, dot } =
    SAVE_STATE[saving ? "saving" : failure ? "error" : dirty ? "unsaved" : "saved"];

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-display-xs text-gray-900">{item.title}</h1>
          <p className="text-sm text-gray-500">{item.description}</p>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <p className="flex items-center gap-2 text-sm text-gray-500">
            <span aria-hidden="true" className={cn("size-2 rounded-full", dot)} />
            {status}
          </p>
          {/* Not the `Tabs` component: that one is href-driven, server rendered,
              and its docblock says it will not pretend to do in-page switching —
              which is exactly what this is. The skin is shared, though, so the
              two segmented controls in the admin cannot drift apart. */}
          <div role="group" aria-label="Editor mode" className={cn("flex", segmented.nav)}>
            {(["edit", "preview"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                onClick={() => setMode(value)}
                className={cn(
                  "text-sm font-medium capitalize",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500",
                  segmented.link,
                  mode === value ? segmented.current : segmented.idle,
                )}
              >
                {value}
              </button>
            ))}
          </div>
          <Button size="sm" disabled title="Publishing a lecture needs an endpoint">
            Publish
          </Button>
        </div>
      </header>

      <div className="rounded-lg border border-gray-100 bg-white p-8">
        <div className="mx-auto flex w-[546px] max-w-full flex-col gap-6">
          {mode === "preview" ? (
            <div className="flex flex-col gap-6">
              {blocks.length === 0 ? (
                <p className="py-12 text-center text-sm text-gray-500">Nothing to preview yet.</p>
              ) : (
                blocks.map((block) => <BlockView key={block.id} block={block} />)
              )}
            </div>
          ) : (
            <>
              {reorder.liveRegion}
              {blocks.length === 0 ? (
                <div className="flex flex-col items-start gap-6">
                  <AddBlock onPick={(kind) => insertAfter(-1, kind)} />
                  <p className="w-full text-center text-sm text-gray-500">
                    Click the + button to add your first block
                  </p>
                </div>
              ) : (
                blocks.map((block, index) => (
                  <div key={block.id} {...reorder.rowProps(index)} className="flex gap-3">
                    {/* The gutter: insert-below, drag, delete — as the comp
                        stacks them to the left of every block. */}
                    <div className="flex w-9 shrink-0 flex-col items-center gap-1">
                      <AddBlock onPick={(kind) => insertAfter(index, kind)} />
                      <DragHandle
                        {...reorder.handleProps(index, block.kind)}
                        className="size-5"
                      />
                      <button
                        type="button"
                        aria-label={`Remove ${block.kind} block`}
                        onClick={() => setBlocks((list) => list.filter((b) => b.id !== block.id))}
                        className="flex size-5 items-center justify-center rounded text-gray-300 hover:text-red-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500"
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                    <div className="min-w-0 flex-1 border-t border-gray-200 pt-3">
                      <BlockEditor
                        block={block}
                        onChange={(next) =>
                          setBlocks((list) => list.map((b) => (b.id === block.id ? next : b)))
                        }
                      />
                    </div>
                  </div>
                ))
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * The "+" and the block-type rail it opens.
 *
 * Its own little popover rather than `DropdownMenu`, because the rail is a
 * vertical column of square chips rather than a list of labelled rows — the
 * shared menu's item markup would have to be bent out of shape to draw it.
 */
function AddBlock({ onPick }: { onPick: (kind: BlockKind) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Add a block"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex size-8 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 shadow-xs hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500"
      >
        <Plus className="size-4" />
      </button>

      {open && (
        // Opens to the LEFT, into the margin beside the gutter, which is where
        // the comp puts it — opening right would lay the rail over the block
        // the author is about to add to.
        <div className="absolute top-0 right-full z-10 mr-2 flex flex-col gap-2">
          {BLOCK_KINDS.map(({ kind, label, title }) => (
            <button
              key={kind}
              type="button"
              title={title}
              aria-label={title}
              onClick={() => {
                onPick(kind);
                setOpen(false);
              }}
              className="flex size-9 items-center justify-center rounded-lg bg-secondary-500 text-xs font-semibold text-white hover:bg-secondary-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500"
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
