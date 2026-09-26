/**
 * A provider's brand mark — Figma 12489:73044-73049.
 *
 * An `<img>` from `public/brand/integrations/`, following the
 * `pathway-cover.tsx` convention rather than the inlined-glyph convention in
 * `components/icons/`. These are multi-colour brand marks: they cannot stroke
 * with `currentColor`, they must not be recoloured, and they are not ours to
 * redraw.
 *
 * The comp wraps each in a 40px disc filled `rgba(240,253,244,0)` — Green/50 at
 * ZERO alpha, a leftover from the status-chip component this slot was built
 * from. That is not a background; it is the absence of one, so none is drawn.
 *
 * Every one of these layers is named `whatsapp` somewhere in the Figma
 * component tree, because the inner layer was never renamed after the first
 * instance. There is no WhatsApp integration. Each asset here was pulled by
 * its own node id and checked against the rendered brand before committing.
 */
export function ProviderLogo({ logoUrl }: { logoUrl: string }) {
  return (
    // Decorative: the provider's name is always rendered beside it.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={logoUrl}
      alt=""
      width={40}
      height={40}
      className="size-10 shrink-0 rounded-md object-contain"
    />
  );
}
