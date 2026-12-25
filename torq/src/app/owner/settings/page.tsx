import { gymLogoUrl } from "@/components/gym-logo";
import { BrandingForm } from "./branding-form";
import type { Metadata } from "next";
import { Avatar } from "@/components/avatar";
import { PhotoUpload } from "@/app/account/photo-upload";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { requireOwner } from "@/lib/owner";
import { PasswordForm } from "@/app/account/password-form";
import { GymForm, OwnerProfileForm } from "./forms";
import { ReferralSettingsForm } from "./referral-form";
import { tiersOf } from "@/lib/referrals";

export const metadata: Metadata = { title: "Settings · Torq" };

export default async function SettingsPage() {
  const { owner } = await requireOwner();
  return (
    <div className="stagger grid gap-6">
      <PageHeader
        title="Settings"
        description="Your gym's details and your own profile."
      />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Gym details</CardTitle>
            <CardDescription>
              Shown to your trainers and members.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <GymForm gym={owner.gym!} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Branding</CardTitle>
            <CardDescription>
              Your logo shows in the app header, on invoices, your join page and
              the check-in poster.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <BrandingForm
              logoUrl={gymLogoUrl(owner.gym!)}
              accent={owner.gym!.brandAccent}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Your profile</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="mb-5">
              <PhotoUpload
                hasPhoto={Boolean(owner.photoUpdatedAt)}
                preview={
                  <Avatar
                    name={owner.fullName}
                    photo={owner}
                    className="size-16 text-lg"
                  />
                }
              />
            </div>
            <OwnerProfileForm me={owner} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Change password</CardTitle>
          </CardHeader>
          <CardContent>
            <PasswordForm />
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Referral program</CardTitle>
          <CardDescription>
            Let well-rated trainers bring in new members with a discount. Only
            the best single discount ever applies.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ReferralSettingsForm
            enabled={owner.gym!.referralEnabled}
            minClients={owner.gym!.referralMinClients}
            tiers={tiersOf(owner.gym!)}
            rewardType={owner.gym!.trainerRewardType}
            rewardValue={owner.gym!.trainerRewardValue}
          />
        </CardContent>
      </Card>
    </div>
  );
}
