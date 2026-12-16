import { readFile } from "node:fs/promises";
import { getSessionUser } from "@/lib/auth/get-session";
import { isInlineMime } from "@/lib/files/file-types";
import { uploadPath } from "@/lib/files/storage";
import { getDocumentForDownload } from "@/features/tickets/document-service";

/** Tải / xem tài liệu đính kèm ticket – chỉ người có quyền xem ticket. */
export async function GET(request: Request, ctx: RouteContext<"/api/documents/[id]">) {
  const user = await getSessionUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0) return new Response("Not found", { status: 404 });

  let doc;
  try {
    doc = await getDocumentForDownload(id, user);
  } catch {
    return new Response("Not found", { status: 404 });
  }
  const bytes = await readFile(uploadPath(doc.storedPath)).catch(() => null);
  if (!bytes) return new Response("Not found", { status: 404 });

  const download = new URL(request.url).searchParams.has("download") || !isInlineMime(doc.mime);
  const name = encodeURIComponent(doc.fileName);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": doc.mime,
      "Content-Length": String(bytes.length),
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${name}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
