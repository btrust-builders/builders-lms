"use client";

import { useState } from "react";
import { Input, type InputProps } from "@/components/ui/input";
import { PasswordRequirements } from "@/components/ui/password-requirements";
import { Eye, EyeOff } from "@/components/icons";

export interface PasswordInputProps
  extends Omit<InputProps, "type" | "trailingAdornment"> {
  /** Render the live "Password must contain:" checklist below the field. */
  showRequirements?: boolean;
}

/**
 * Password field with a visibility toggle, per Figma node 12489:71092.
 *
 * Tracks its own value for the checklist so callers can leave the field
 * uncontrolled — the value reaches the server through `name` and FormData,
 * and nothing outside this component ever read it.
 */
export function PasswordInput({
  showRequirements = false,
  onChange,
  className,
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState("");
  const ToggleIcon = visible ? Eye : EyeOff;

  return (
    <div className="flex w-full flex-col gap-1.5">
      <Input
        {...props}
        type={visible ? "text" : "password"}
        className={className}
        onChange={(e) => {
          if (showRequirements) setValue(e.target.value);
          onChange?.(e);
        }}
        trailingAdornment={
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Hide password" : "Show password"}
            aria-pressed={visible}
            className="-m-1 rounded p-1 text-gray-400 transition-colors hover:text-gray-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500"
          >
            <ToggleIcon className="size-4" />
          </button>
        }
      />
      {showRequirements && <PasswordRequirements value={value} />}
    </div>
  );
}
