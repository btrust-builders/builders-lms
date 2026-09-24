import Link from "next/link";

/**
 * Fixed footer on the white panel: 64px tall, pinned to the bottom of the
 * full 1024px panel (Figma node 11820:80967).
 *
 * It is absolutely positioned rather than a flex child on purpose — the
 * content column above it is centred on the *full* panel height (y=512 on
 * every frame), which only holds if the footer is out of flow.
 */
export function SiteFooter() {
  return (
    <footer className="absolute inset-x-0 bottom-0 flex h-16 items-center justify-between bg-white px-6 text-sm text-primary-500 lg:px-20">
      <p>&copy; Btrust {new Date().getFullYear()}</p>
      <nav className="flex gap-4">
        <Link href="/privacy" className="hover:underline">
          Privacy policy
        </Link>
        <Link href="/terms" className="hover:underline">
          Terms &amp; Conditions
        </Link>
      </nav>
    </footer>
  );
}
