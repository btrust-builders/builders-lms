"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface OtpInputProps {
  /** Name of the hidden input that carries the joined value into FormData. */
  name: string;
  length?: number;
  error?: boolean;
  autoFocus?: boolean;
}

/**
 * Segmented one-time-code input — Figma "Verification code input field"
 * (node 1106:67077).
 *
 * DESIGN DEVIATION: Figma shows 4 boxes at 96x96 with 12px gaps (420px total).
 * The backend issues a SIX digit reset code (`POST /auth/forgot-password/verify`,
 * re-checked server-side against /^\d{6}$/), so six boxes are required. Six
 * 96px boxes plus five 12px gaps would need 636px and the content column is
 * 576px, so the boxes flex down to 86px and the digit scales with them
 * (60px -> 54px) to preserve the design's box-to-type ratio. The 12px gutter,
 * the radius, the borders and the focus ring are all exactly as designed.
 */
export function OtpInput({
  name,
  length = 6,
  error = false,
  autoFocus = false,
}: OtpInputProps) {
  const [digits, setDigits] = useState<string[]>(() => Array<string>(length).fill(""));
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  const focusAt = (index: number) => {
    const el = refs.current[Math.max(0, Math.min(length - 1, index))];
    el?.focus();
    el?.select();
  };

  /**
   * Always derive from `prev`, never from the `digits` captured by this render.
   * Several keystrokes can land in one React batch, and a copy of the render
   * closure would make each one overwrite the last.
   */
  const writeAt = (index: number, values: string[]) =>
    setDigits((prev) => {
      const next = [...prev];
      for (let i = 0; i < values.length && index + i < length; i++) {
        next[index + i] = values[i];
      }
      return next;
    });

  const handleChange = (index: number, raw: string) => {
    const typed = raw.replace(/\D/g, "");
    if (!typed) {
      // Field cleared, e.g. by selecting and deleting.
      writeAt(index, [""]);
      return;
    }
    // Typing into a filled box, or an autofill dropping several digits at once,
    // both arrive here — spread whatever we got across the remaining boxes.
    writeAt(index, typed.split(""));
    focusAt(index + typed.length);
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case "Backspace":
        e.preventDefault();
        if (digits[index]) {
          writeAt(index, [""]);
        } else if (index > 0) {
          // Empty box: step back and clear the previous one.
          writeAt(index - 1, [""]);
          focusAt(index - 1);
        }
        break;
      case "ArrowLeft":
        e.preventDefault();
        focusAt(index - 1);
        break;
      case "ArrowRight":
        e.preventDefault();
        focusAt(index + 1);
        break;
      case "Home":
        e.preventDefault();
        focusAt(0);
        break;
      case "End":
        e.preventDefault();
        focusAt(length - 1);
        break;
    }
  };

  const handlePaste = (index: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;
    e.preventDefault();
    writeAt(index, pasted.split(""));
    focusAt(index + pasted.length);
  };

  return (
    <div className="flex w-full gap-3">
      <input type="hidden" name={name} value={digits.join("")} readOnly />
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(el) => {
              refs.current[index] = el;
            }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            // Only the first box carries this, or iOS offers to autofill the
            // whole code into every box.
            autoComplete={index === 0 ? "one-time-code" : "off"}
            autoFocus={autoFocus && index === 0}
            aria-label={`Digit ${index + 1} of ${length}`}
            aria-invalid={error || undefined}
            value={digit}
            placeholder="0"
            onChange={(e) => handleChange(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onPaste={(e) => handlePaste(index, e)}
            onFocus={(e) => e.target.select()}
            className={cn(
              "aspect-square min-w-0 flex-1 rounded-lg border bg-white text-center",
              "font-display text-[54px] leading-none font-medium tracking-[-0.0675rem]",
              "drop-shadow-[0_1px_1px_rgba(0,0,0,0.05)] outline-none",
              "placeholder:text-gray-300",
              digit ? "border-primary-300 text-primary-600" : "border-gray-300",
              error && "border-red-500",
              "focus:ring-4 focus:ring-primary-100",
            )}
        />
      ))}
    </div>
  );
}
