/**
 * Dev login bypass flag. Enabled ONLY when Discord OAuth is not really
 * configured (missing/stub client id) or when ALLOW_DEV_LOGIN=true is set
 * explicitly. Buyers with real credentials never see the buttons.
 */
export function isDevLoginEnabled(): boolean {
  if (process.env.ALLOW_DEV_LOGIN === "true") return true;
  if (process.env.ALLOW_DEV_LOGIN === "false") return false;
  const id = process.env.DISCORD_CLIENT_ID ?? "";
  const secret = process.env.DISCORD_CLIENT_SECRET ?? "";
  return (
    id === "" || secret === "" || id === "stub" || secret === "stub"
  );
}
