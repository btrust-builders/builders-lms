import { Edit02 } from "@/components/icons";
import { TextLink } from "@/components/ui/text-link";

export interface SummaryItem {
  label: string;
  value: React.ReactNode;
}

export interface SummaryCardProps {
  title: string;
  items: readonly SummaryItem[];
  action?: { label: string; href: string };
}

/**
 * Read-back card on the Confirm Details step (Figma node 12489:71405):
 * a #F9FAFB card with a header row, a dashed divider and a two-column
 * label/value grid.
 */
export function SummaryCard({ title, items, action }: SummaryCardProps) {
  return (
    <section className="rounded-xl border border-gray-200 bg-gray-50 p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-medium text-gray-700">{title}</h2>
        {action && (
          <TextLink href={action.href} className="inline-flex items-center gap-1">
            {action.label}
            <Edit02 className="size-4" />
          </TextLink>
        )}
      </div>
      <hr className="my-4 border-t border-dashed border-gray-200" />
      {/* Column-major: Figma reads the first half of the fields down the left
          column and the rest down the right, not left-to-right in pairs. */}
      <dl
        className="grid grid-flow-col grid-cols-2 gap-x-4 gap-y-5"
        style={{ gridTemplateRows: `repeat(${Math.ceil(items.length / 2)}, auto)` }}
      >
        {items.map((item) => (
          <div key={item.label} className="flex flex-col gap-0.5">
            <dt className="text-sm text-gray-500">{item.label}</dt>
            <dd className="flex items-center gap-2 text-base text-gray-700">
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
