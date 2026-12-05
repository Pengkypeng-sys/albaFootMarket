import { endSession, ok } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  await endSession();
  return ok();
}
