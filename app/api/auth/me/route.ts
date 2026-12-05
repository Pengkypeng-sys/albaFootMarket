import { currentUser, ok } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  return ok({ user: await currentUser() });
}
