import type { Metadata } from "next";

import { PageHeader } from "@/components/page-header";
import { requireProfile } from "@/lib/auth";
import { CoachChat } from "./coach-chat";

export const metadata: Metadata = { title: "Ask the coach · Torq" };

export default async function CoachPage() {
  const member = await requireProfile(["MEMBER"]);
  return (
    <div className="grid gap-6">
      <PageHeader
        title="Ask the coach"
        description="Your AI coach knows your goal, plans and recent logs. For plan changes or pain, talk to your trainer."
      />
      <CoachChat firstName={member.fullName.split(" ")[0]} />
    </div>
  );
}
