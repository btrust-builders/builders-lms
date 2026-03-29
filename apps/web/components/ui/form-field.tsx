interface FormFieldProps {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  minLength?: number;
}

export function FormField({
  label,
  name,
  type = "text",
  required,
  minLength,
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
        style={{ display: "block", width: "100%", padding: 8, marginTop: 4 }}
      />
    </div>
  );
}
