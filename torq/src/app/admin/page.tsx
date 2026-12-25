import { redirect } from "next/navigation";

/** The old platform admin page moved to the Superadmin portal. */
export default function AdminRedirect() {
  redirect("/superadmin");
}
