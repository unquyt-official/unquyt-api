import { MessageCircle, Phone } from "lucide-react";

import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";

/** One-tap WhatsApp and call buttons (India numbers get +91). */
export function ContactButtons({
  phone,
  message,
  size = "sm",
  className,
}: {
  phone: string | null;
  message?: string;
  size?: "sm" | "default" | "lg";
  className?: string;
}) {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  const intl = digits.length === 10 ? `91${digits}` : digits;
  const wa = `https://wa.me/${intl}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
  return (
    <div className={cn("flex gap-2", className)}>
      <a
        href={wa}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonVariants({ size })}
      >
        <MessageCircle /> WhatsApp
      </a>
      <a
        href={`tel:+${intl}`}
        className={buttonVariants({ size, variant: "outline" })}
      >
        <Phone /> Call
      </a>
    </div>
  );
}
