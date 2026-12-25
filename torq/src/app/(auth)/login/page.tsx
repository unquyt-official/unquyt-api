import type { Metadata } from "next";
import Link from "next/link";

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in · Torq" };

export default function LoginPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Welcome back</CardTitle>
        <CardDescription>
          Log in as a gym owner, trainer or member.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <LoginForm />
      </CardContent>
      <CardFooter className="text-muted-foreground justify-center text-sm">
        Own a gym?&nbsp;
        <Link
          href="/signup"
          className="text-primary font-medium hover:underline"
        >
          Register it on Torq
        </Link>
      </CardFooter>
    </Card>
  );
}
