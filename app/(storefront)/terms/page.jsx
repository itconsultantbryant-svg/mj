import { permanentRedirect } from "next/navigation";

export default function TermsRedirect() {
  permanentRedirect("/pages/terms");
}
