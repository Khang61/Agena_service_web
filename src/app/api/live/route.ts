import { NextResponse } from "next/server";
import { getLiveVersion } from "@/features/tickets/live-version";
import { getSessionUser } from "@/lib/auth/get-session";

/** Trình duyệt hỏi định kỳ "có gì mới không" (xem components/layout/live-refresh.tsx). */
export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user || !user.isActive) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const raw = new URL(request.url).searchParams.get("ticket");
  const ticketId = raw && /^\d{1,9}$/.test(raw) ? Number(raw) : null;
  const v = await getLiveVersion(user, ticketId);
  return NextResponse.json({ v }, { headers: { "Cache-Control": "no-store" } });
}
