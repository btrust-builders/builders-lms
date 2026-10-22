import { CheckLine } from "@/components/icons";
import { Card, CardHeader } from "@/components/ui/card";

/**
 * Static copy, straight from the comp. When the program writes its real rubric
 * this becomes content, not code.
 */
const GUIDELINES = [
  "Verify cryptographical correctness against test cases.",
  "Provide suggestions on coding style",
  "Scale rubric points to compute final scores.",
];

/**
 * "Submission Review Guidelines" — Figma 13728:147865. The one card on the
 * page drawn on a gray field with a heavier border, so it reads as reference
 * material rather than data.
 */
export function ReviewGuidelinesCard() {
  return (
    <Card className="flex flex-col gap-4 border-gray-300 bg-gray-100 p-6">
      <CardHeader title="Submission Review Guidelines" divider />
      <ul className="flex flex-col">
        {GUIDELINES.map((line) => (
          <li
            key={line}
            className="flex gap-2 border-b border-gray-200 py-4 first:pt-0 last:border-b-0 last:pb-0"
          >
            <CheckLine className="text-gray-400" />
            <span className="text-base text-gray-600">{line}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
