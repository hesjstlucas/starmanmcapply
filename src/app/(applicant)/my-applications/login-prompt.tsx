import Link from "next/link";
import { buttonVariants } from "@/components/ui/button-variants";

export function LoginPrompt() {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="rounded-xl border bg-card p-10 text-center">
        <p className="font-medium">Sign in to see your applications.</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Your history is tied to your Discord account.
        </p>
        <Link className={buttonVariants({ className: "mt-4" })} href="/login">
          Sign in with Discord
        </Link>
      </div>
    </div>
  );
}
