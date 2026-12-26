"use client";

import { useEffect, useState } from "react";
import { Check, Link01 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/clipboard";

const LABEL = { idle: "Copy link", copied: "Copied", failed: "Couldn’t copy" } as const;

/**
 * "Copy link" — a session's call link on the clipboard (Figma 13728:165091,
 * 13728:166643). Says "Copied" for two seconds once the write succeeds, or
 * "Couldn’t copy" when the browser refuses it, announced politely, so the
 * click is never silent and never claims a copy that did not happen.
 */
export function CopyLinkButton({ url, title }: { url: string; title: string }) {
  const [result, setResult] = useState<keyof typeof LABEL>("idle");
  useEffect(() => {
    if (result === "idle") return;
    const timer = setTimeout(() => setResult("idle"), 2000);
    return () => clearTimeout(timer);
  }, [result]);

  return (
    <Button
      variant="secondary"
      size="sm"
      className="shrink-0 gap-2"
      aria-label={`Copy the call link for ${title}`}
      onClick={async () => setResult((await copyText(url)) ? "copied" : "failed")}
    >
      {result === "copied" ? <Check className="size-5" /> : <Link01 className="size-5" />}
      <span aria-live="polite">{LABEL[result]}</span>
    </Button>
  );
}
