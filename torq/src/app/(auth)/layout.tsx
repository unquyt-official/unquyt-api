import Link from "next/link";
import { Logo } from "@/components/logo";
import { ThemePicker } from "@/components/theme-picker";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="bg-muted/40 relative flex flex-1 flex-col items-center justify-center overflow-hidden px-4 py-12">
      <div
        aria-hidden
        className="bg-primary/15 pointer-events-none absolute -top-32 left-1/2 size-[36rem] -translate-x-1/2 rounded-full blur-3xl"
      />
      <ThemePicker className="hover:bg-muted absolute top-4 right-4" />
      <Link href="/" className="relative mb-8">
        <Logo className="text-4xl" />
      </Link>
      <div className="relative w-full max-w-md">{children}</div>
    </main>
  );
}
