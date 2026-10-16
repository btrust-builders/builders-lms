"use client";

import { useCallback, useId, useRef, useState } from "react";
import { UploadCloud } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { FieldError, describedBy } from "@/components/ui/field";
import { UploadDropzoneFace } from "@/components/ui/upload-placeholder";
import { cn } from "@/lib/utils";
import {
  COVER_SNIFF_BYTES,
  COVER_TYPES,
  MAX_COVER_BYTES,
  sniffCoverType,
} from "@/lib/validation/pathway-options";

export interface CoverUploadProps {
  /** The file held, with an object URL to preview it by. The caller owns both. */
  value: { file: File; previewUrl: string } | null;
  /** A file that passed the checks below, or `null` for Remove. */
  onChange: (file: File | null) => void;
}

// 800×400 is advice, not a rule: nothing checks dimensions, so no image
// library has to load just to read them.
const HINT = "PNG, JPG, WebP or GIF, up to 2 MB (recommended 800×400)";

/** Size first, then the bytes: the signature also rules out an empty file
 *  and any type the extension merely claims. */
async function problemWith(file: File) {
  if (file.size > MAX_COVER_BYTES) return "That image is over 2 MB. Choose a smaller one.";
  const head = new Uint8Array(await file.slice(0, COVER_SNIFF_BYTES).arrayBuffer());
  if (!sniffCoverType(head)) return "Choose a PNG, JPG, WebP or GIF image.";
  return undefined;
}

function sizeLabel(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * The pathway cover picker — the Figma dropzone, made a real control.
 *
 * One `<input type="file">`, always mounted and visually hidden rather than
 * `display: none`, so it keeps its place in the tab order and Enter or Space
 * opens the native picker. The dropzone is its `<label>`, which draws the
 * focus ring through `peer`. Once a file is held, Replace re-opens the same
 * input and the input leaves the tab order, so there is no invisible stop.
 *
 * The checks here only spare a doomed upload; the backend is the gate.
 */
export function CoverUpload({ value, onChange }: CoverUploadProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();
  // Keys the error, so a second rejection with the same message still puts a
  // new node into the live region and is announced.
  const [rejections, setRejections] = useState(0);
  const [dragging, setDragging] = useState(false);

  // When Replace mounts with focus still on the input — a pick made from the
  // keyboard or a click — focus follows to Replace, the input having just
  // left the tab order behind the preview. A drop never focused the input.
  const focusReplaceOnMount = useCallback((button: HTMLButtonElement | null) => {
    if (button && document.activeElement === inputRef.current) button.focus();
  }, []);

  const hintId = `${id}-hint`;

  async function pick(file: File | undefined) {
    if (!file) return;
    const problem = await problemWith(file);
    setError(problem);
    if (problem) setRejections((n) => n + 1);
    else onChange(file);
  }

  return (
    <div className="relative flex flex-col gap-1.5">
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={COVER_TYPES.join(",")}
        aria-label="Cover image"
        aria-describedby={
          [value ? undefined : hintId, describedBy(id, error)].filter(Boolean).join(" ") || undefined
        }
        aria-invalid={error ? true : undefined}
        tabIndex={value ? -1 : undefined}
        className="peer sr-only"
        onChange={(event) => {
          pick(event.target.files?.[0]);
          // Cleared so choosing the same file again still fires a change.
          event.target.value = "";
        }}
      />

      {value ? (
        <div className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- a blob: URL, which next/image cannot load */}
          <img
            src={value.previewUrl}
            alt="Selected cover"
            className="h-20 w-40 shrink-0 rounded-lg object-cover"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="truncate text-sm font-medium text-gray-900">{value.file.name}</p>
            <p className="text-sm text-gray-500">{sizeLabel(value.file.size)}</p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button
              ref={focusReplaceOnMount}
              variant="secondary"
              size="sm"
              aria-label="Replace cover image"
              onClick={() => inputRef.current?.click()}
            >
              Replace
            </Button>
            <Button
              variant="danger"
              size="sm"
              aria-label="Remove cover image"
              onClick={() => {
                setError(undefined);
                onChange(null);
                // The button is about to go; the dropzone's input is next.
                inputRef.current?.focus();
              }}
            >
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <label
          htmlFor={id}
          className={cn(
            "block cursor-pointer rounded-xl",
            "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-secondary-500",
          )}
          onDragOver={(event) => {
            // Without this the browser opens the file instead of dropping it.
            event.preventDefault();
            event.dataTransfer.dropEffect = "copy";
            setDragging(true);
          }}
          onDragLeave={(event) => {
            // dragleave also fires moving onto a child; only leaving counts.
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              setDragging(false);
            }
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            pick(event.dataTransfer.files[0]);
          }}
        >
          <UploadDropzoneFace
            icon={UploadCloud}
            cta="Click to upload"
            hint={HINT}
            hintId={hintId}
            className={cn(
              "transition-colors hover:bg-gray-50",
              dragging && "border-secondary-500 bg-secondary-25 hover:bg-secondary-25",
              error && !dragging && "border-red-300",
            )}
          />
        </label>
      )}

      {/* A live region that exists before the message does, so a rejected file
          is announced — the picker gives no other feedback. */}
      <div aria-live="polite">
        <FieldError key={rejections} id={id} error={error} />
      </div>
    </div>
  );
}
