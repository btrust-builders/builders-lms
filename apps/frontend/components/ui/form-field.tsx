import type { HTMLInputTypeAttribute, InputHTMLAttributes } from "react";

interface FormFieldProps {
  label: string;
  name: string;
  type?: HTMLInputTypeAttribute;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  inputMode?: InputHTMLAttributes<HTMLInputElement>["inputMode"];
  autoComplete?: string;
  defaultValue?: string;
}

export function FormField({
  label,
  name,
  type = "text",
  required,
  minLength,
  maxLength,
  pattern,
  inputMode,
  autoComplete,
  defaultValue,
}: FormFieldProps) {
  return (
    <div style={{ marginBottom: 16 }}>
      <label htmlFor={name}>{label}</label>
      <input
        id={name}
        name={name}
        type={type}
        required={required}
        minLength={minLength}
        maxLength={maxLength}
        pattern={pattern}
        inputMode={inputMode}
        autoComplete={autoComplete}
        defaultValue={defaultValue}
        style={{ display: "block", width: "100%", padding: 8, marginTop: 4 }}
      />
    </div>
  );
}
