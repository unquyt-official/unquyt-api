import Link from "next/link";
import { Pencil } from "lucide-react";

import { buttonVariants } from "@/components/ui/button-variants";

/** Explicit "Edit" action for a list row. */
export function EditLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      className={buttonVariants({ variant: "ghost", size: "sm" })}
    >
      <Pencil /> <span className="hidden sm:inline">Edit</span>
    </Link>
  );
}
