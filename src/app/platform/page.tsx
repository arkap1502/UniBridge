import { redirect } from "next/navigation";

/** The platform console moved into the admin portal. Keep old links working. */
export default function PlatformPage() {
  redirect("/admin");
}
