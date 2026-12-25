"use client";

import { useActionState, useState } from "react";
import { Check, Copy, KeyRound, MessageCircle, UserX } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FormStatus } from "@/components/form-status";
import { SubmitButton } from "@/components/submit-button";
import {
  grantAccess,
  resetAccessPassword,
  revokeAccess,
  type AccessState,
} from "./access-actions";

type Props = {
  profileId: string;
  hasLogin: boolean;
  email: string | null;
  phone: string | null;
  name: string;
  gymName: string;
  configured: boolean;
};

/** Card to give, reset or remove a member's / trainer's portal login. */
export function AccessPanel(props: Props) {
  const { profileId, hasLogin, email, configured } = props;
  const [grantState, grant] = useActionState<AccessState, FormData>(
    grantAccess,
    {},
  );
  const [resetState, reset] = useActionState<AccessState, FormData>(
    resetAccessPassword,
    {},
  );
  const [revokeState, revoke] = useActionState<AccessState, FormData>(
    revokeAccess,
    {},
  );

  const credentials = resetState.credentials ?? grantState.credentials;
  const hidden = <input type="hidden" name="profileId" value={profileId} />;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Portal access
          {hasLogin ? (
            <Badge className="bg-primary/15 text-primary border-transparent">
              Can log in
            </Badge>
          ) : (
            <Badge variant="outline">No login</Badge>
          )}
        </CardTitle>
        <CardDescription>
          {hasLogin
            ? `Logs in at Torq with ${email}.`
            : "Give them a login to see their plans and log workouts."}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {!configured && (
          <p className="bg-accent text-accent-foreground rounded-lg p-3 text-sm">
            Logins are not set up yet. Add <code>SUPABASE_SECRET_KEY</code> to
            your <code>.env</code> file.
          </p>
        )}

        {credentials && <CredentialsBox {...props} {...credentials} />}

        {!hasLogin ? (
          <form action={grant} className="grid gap-2">
            {hidden}
            {!email && (
              <p className="text-muted-foreground text-sm">
                Add an email address above first. It&apos;s their login ID.
              </p>
            )}
            <SubmitButton
              disabled={!email || !configured}
              pendingLabel="Creating login…"
            >
              <KeyRound /> Give portal access
            </SubmitButton>
            <FormStatus state={grantState.credentials ? {} : grantState} />
          </form>
        ) : (
          <div className="flex flex-wrap gap-2">
            <form action={reset}>
              {hidden}
              <SubmitButton
                variant="outline"
                disabled={!configured}
                pendingLabel="Resetting…"
              >
                <KeyRound /> Reset password
              </SubmitButton>
            </form>
            <form action={revoke}>
              {hidden}
              <SubmitButton
                variant="destructive"
                disabled={!configured}
                pendingLabel="Removing…"
              >
                <UserX /> Remove access
              </SubmitButton>
            </form>
          </div>
        )}
        <FormStatus state={resetState.credentials ? {} : resetState} />
        <FormStatus state={revokeState} />
      </CardContent>
    </Card>
  );
}

function CredentialsBox({
  name,
  gymName,
  phone,
  email,
  password,
}: Props & { email: string; password: string }) {
  const [copied, setCopied] = useState(false);
  const loginUrl = `${window.location.origin}/login`;
  const message =
    `Hi ${name.split(" ")[0]}! Your ${gymName} login on Torq:\n` +
    `${loginUrl}\nEmail: ${email}\nPassword: ${password}\n` +
    `Please change your password after logging in.`;

  // wa.me needs digits only, with country code (assume India for 10-digit numbers).
  const digits = phone?.replace(/\D/g, "") ?? "";
  const waNumber = digits.length === 10 ? `91${digits}` : digits;
  const waHref = `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;

  return (
    <div className="bg-primary/5 border-primary/30 grid gap-3 rounded-lg border p-4">
      <p className="text-sm font-medium">
        Share these details now. The password won&apos;t be shown again.
      </p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Email</dt>
        <dd className="font-mono break-all">{email}</dd>
        <dt className="text-muted-foreground">Password</dt>
        <dd className="font-mono">{password}</dd>
      </dl>
      <div className="flex flex-wrap gap-2">
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ size: "sm" })}
        >
          <MessageCircle /> Send on WhatsApp
        </a>
        <button
          type="button"
          className={buttonVariants({ size: "sm", variant: "outline" })}
          onClick={async () => {
            await navigator.clipboard.writeText(message);
            setCopied(true);
          }}
        >
          {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy message"}
        </button>
      </div>
    </div>
  );
}
