import { permanentRedirect } from "next/navigation";

/**
 * The Figma design has no self-serve signup screen — account creation now runs
 * through the onboarding wizard. Kept as a redirect so existing links and
 * bookmarks do not 404.
 */
export default function RegisterPage() {
  permanentRedirect("/onboarding");
}
