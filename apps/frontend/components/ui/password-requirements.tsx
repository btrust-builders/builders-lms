import { PASSWORD_RULES } from "@/lib/validation/password-rules";
import { cn } from "@/lib/utils";

/**
 * The inline "Password must contain:" row. Satisfied rules turn green and are
 * struck through, as in Figma node 12489:71092.
 */
export function PasswordRequirements({ value }: { value: string }) {
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-500">
      <span>Password must contain:</span>
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(value);
        return (
          <span
            key={rule.id}
            className={cn(met && "font-medium text-green-600 line-through")}
          >
            {rule.label}
            <span className="sr-only">{met ? " (met)" : " (not met)"}</span>
          </span>
        );
      })}
    </p>
  );
}
