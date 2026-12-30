import type { DefaultUser } from "next-auth";
import type { AppRole } from "@/lib/enums";

// The adapter user also carries the app role (read in the session callback).
declare module "next-auth" {
  interface User extends DefaultUser {
    appRole?: AppRole;
  }
}
