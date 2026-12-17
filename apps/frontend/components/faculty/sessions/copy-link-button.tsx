"use client";

import { useEffect, useState } from "react";
import { Check, Link01 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/clipboard";

/**
 * "Copy link" — a session's call link on the clipboard (Figma 13728:165091,
 * 13728:166643). Says "Copied" for two seconds, announced politely, so the
 * click is not silent.
 */
export function CopyLinkButton({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <Button
      variant="secondary"
      size="sm"
      className="shrink-0 gap-2"
      aria-label={`Copy the call link for ${title}`}
      onClick={() => {
        copyText(url);
        setCopied(true);
      }}
    >
      {copied ? <Check className="size-5" /> : <Link01 className="size-5" />}
      <span aria-live="polite">{copied ? "Copied" : "Copy link"}</span>
    </Button>
  );
}
