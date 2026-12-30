import { LoginButtons } from "./login-buttons";
import { isDevLoginEnabled } from "@/lib/dev-login";

export default function LoginPage() {
  const devEnabled = isDevLoginEnabled();
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Applications run through Discord. One click, no passwords.
        </p>
        <div className="mt-6">
          <LoginButtons
            devLoginEnabled={devEnabled}
            presetRoles={["applicant", "reviewer", "admin", "owner"]}
          />
        </div>
      </div>
    </div>
  );
}
