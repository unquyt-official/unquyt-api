"use client";

import { useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";

import { buttonVariants } from "@/components/ui/button-variants";

/** The gym's public join link with copy + WhatsApp share. */
export function ShareBox({ url, gymName }: { url: string; gymName: string }) {
  const [copied, setCopied] = useState(false);
  const text = `💪 Join ${gymName}! See our plans and today's offers: ${url}`;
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
        <a
          className={buttonVariants({ variant: "ghost", size: "sm" })}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
        >
          Preview page
        </a>
      </div>
    </div>
  );
}
