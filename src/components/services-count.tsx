import { NavCount } from "@/components/nav-count";
import { getMyServices } from "@/lib/preferences";

// Rendered on the server because the services cookie is httpOnly. The layout wraps it in
// <Suspense>, so reading the cookie doesn't stop any page from being prerendered.
export async function ServicesCount() {
  const count = (await getMyServices()).length;
  return count > 0 ? <NavCount count={count} label="selected" /> : null;
}
