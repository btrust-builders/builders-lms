import { Download01 } from "@/components/icons";
import { Button } from "@/components/ui/button";

/**
 * The Program Analytics topbar action, shared by the page and its loading
 * screen so the topbar does not change when the data lands.
 *
 * Drawn and disabled: there is no export menu, modal, format picker or
 * destination anywhere in the band. The comp gives it the `announcement-02`
 * megaphone, copy-pasted from the Post Notice button it replaces; substituted
 * with `Download01`.
 */
export function ExportReportsButton() {
  return (
    <Button size="sm" disabled className="gap-2">
      <Download01 className="size-5" />
      Export Reports
    </Button>
  );
}
