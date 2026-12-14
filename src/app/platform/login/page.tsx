import { redirect } from "next/navigation";

/** The platform sign-in moved into the admin portal. Keep old links working. */
export default function PlatformLoginPage() {
  redirect("/admin/login");
}
