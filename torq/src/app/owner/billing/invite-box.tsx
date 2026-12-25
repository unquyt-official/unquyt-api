"use client";

import { useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";

import { buttonVariants } from "@/components/ui/button-variants";

/** The gym's Torq invite link, with copy and WhatsApp share. */
export function InviteBox({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const text = `I run my gym on Torq: members, workout and meal plans, check-in and fees in one app. Sign up with my link for a 30-day free trial: ${url}`;
  return (
    <div className="grid gap-3">
      <code className="bg-muted rounded-lg p-3 text-sm break-all">{url}</code>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={buttonVariants({ variant: "outline", size: "sm" })}
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopied(true);
          }}
        >
          {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy link"}
        </button>
        <a
          className={buttonVariants({ size: "sm" })}
          target="_blank"
          rel="noopener noreferrer"
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
        >
          <MessageCircle /> Share on WhatsApp
        </a>
      </div>
    </div>
  );
}
