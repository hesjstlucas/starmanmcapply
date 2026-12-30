import Link from "next/link";
import { buttonVariants } from "@/components/ui/button-variants";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <p className="font-mono text-sm text-muted-foreground">404</p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight">
        This page doesn&apos;t exist.
      </h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        The link may be old or mistyped. Open applications live on the home
        page.
      </p>
      <Link className={buttonVariants({ className: "mt-6" })} href="/">
        Back to applications
      </Link>
    </div>
  );
}
