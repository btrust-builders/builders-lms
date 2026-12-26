"use client";

import { Link01, Plus, UploadCloud } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { RemoveButton } from "@/components/ui/remove-button";
import { Toggle } from "@/components/ui/toggle";
import { UploadPlaceholder } from "@/components/ui/upload-placeholder";
import { WizardSection } from "@/components/ui/wizard/wizard-shell";
import { SessionWizardShell } from "@/components/faculty/sessions/wizard/session-wizard-shell";
import { useStepGuard } from "@/components/faculty/sessions/wizard/use-session-draft";
import { isLink } from "@/components/faculty/sessions/wizard/wizard-steps";
import { addRow, emptyLink, removeRow, updateDraft, updateRow } from "@/lib/session-draft-store";
import { MAX_SESSION_ITEMS, RESOURCE_URL_MAX_LENGTH } from "@/lib/validation/live-session-options";

/**
 * Step 4, Resources — Figma 13728:174845 (off) and 175811 (on): an upload
 * dropzone and "Add URL" rows.
 *
 * Links only, as decided for Live Sessions: the dropzone is drawn disabled
 * (there is no file storage for sessions yet) and the URL rows are real. A
 * blank row is dropped on publish; a typed one must be an http(s) link.
 */
export default function ScheduleResourcesStep() {
  const { draft, ready } = useStepGuard("resources");
  if (!ready) return null;

  return (
    <SessionWizardShell current="resources">
      <WizardSection
        title="Upload Resources"
        description="Upload images, videos, or documents participants will need to study for this session."
      >
        <Toggle
          bordered={false}
          label="Resources for this session"
          checked={draft.resourcesOn}
          onChange={(on) =>
            updateDraft({
              resourcesOn: on,
              // One empty row to type into, the comp's second row.
              links: on && draft.links.length === 0 ? [emptyLink()] : on ? draft.links : [],
            })
          }
        />
      </WizardSection>

      {draft.resourcesOn && (
        <>
          <div className="flex flex-col gap-2">
            <UploadPlaceholder
              icon={UploadCloud}
              cta="Click to upload"
              hint="SVG, PNG, JPG or GIF (max. 800×400px)"
            />
            <p className="text-sm text-gray-500">File uploads aren&apos;t available yet — add links below.</p>
          </div>

          <section className="flex flex-col gap-4">
            <CardHeader
              title="Add URL"
              actions={
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={draft.links.length >= MAX_SESSION_ITEMS}
                  onClick={() => addRow("links", emptyLink())}
                >
                  <Plus className="size-5" />
                  Add URL
                </Button>
              }
              divider
            />
            {draft.links.map((link, index) => {
              const bad = link.url.trim() !== "" && !isLink(link.url);
              return (
                <div key={link.id} className="flex items-start gap-3">
                  <Input
                    aria-label={`Link ${index + 1}`}
                    containerClassName="flex-1"
                    type="url"
                    leadingIcon={<Link01 className="size-5" />}
                    placeholder="Paste url here"
                    maxLength={RESOURCE_URL_MAX_LENGTH}
                    value={link.url}
                    error={bad ? "Links start with http:// or https://." : undefined}
                    onChange={(event) => updateRow("links", link.id, { url: event.target.value })}
                  />
                  <RemoveButton label={`Remove link ${index + 1}`} onClick={() => removeRow("links", link.id)} />
                </div>
              );
            })}
          </section>
        </>
      )}
    </SessionWizardShell>
  );
}
