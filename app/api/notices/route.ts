import { z } from "zod";
import {
  ApiError,
  authorize,
  requireOwner,
  isAdmin,
  json,
  failure,
} from "@/lib/security";
import { memberDatabase, publicDatabase, databaseError } from "@/lib/storage";
import { noticeSchema, validFile } from "@/lib/notices";
const fields =
  "id,title,body,category,priority,audience,state,pinned,starts,expires,link,mime,revision";
const key = z.object({
  id: z.string().uuid(),
  revision: z.number().int().positive(),
});
export async function GET(req: Request) {
  try {
    const params = new URL(req.url).searchParams;
    const manage = params.has("manage"),
      history = params.has("history");
    const user = manage || history ? await requireOwner(req) : await isAdmin();
    const db = user ? await memberDatabase() : publicDatabase();
    if (history) {
      const start = z.coerce.number().int().min(0).parse(params.get("history"));
      const { data, error, count } = await db
        .from("church_notice_history")
        .select("*", { count: "exact" })
        .order("id", { ascending: false })
        .range(start, start + 9);
      databaseError(error);
      return json({ rows: data, count });
    }
    const now = new Date().toISOString();
    const file = params.get("file");
    const query = db
      .from("church_notices")
      .select(file ? "mime,payload,revision" : fields);
    if (!manage) {
      query
        .eq("state", "live")
        .lte("starts", now)
        .or("expires.is.null,expires.gt." + now)
        .in("audience", user ? ["public", "team", user.role] : ["public"]);
    }
    if (file) {
      const { data, error } = await query
        .eq("id", z.string().uuid().parse(file))
        .eq("revision", Number(params.get("rev")))
        .maybeSingle();
      databaseError(error);
      const { mime, payload } =
        (data as unknown as { mime: string; payload: string }) || {};
      if (!mime || !validFile(mime, payload))
        throw new ApiError(404, "Anexo indisponível.");
      const pdf = mime === "application/pdf";
      return new Response(
        Uint8Array.from(atob(payload), (c) => c.charCodeAt(0)),
        {
          headers: {
            "Content-Type": mime,
            "Content-Disposition": pdf
              ? 'attachment; filename="aviso.pdf"'
              : "inline",
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "default-src 'none'; sandbox",
          },
        },
      );
    }
    const rows = [];
    for (let i = 0; ; i += 500) {
      const { data, error } = await query
        .order("pinned", { ascending: false })
        .order("starts", { ascending: false })
        .order("id")
        .range(i, i + 499);
      databaseError(error);
      rows.push(...(data || []));
      if (!data || data.length < 500) break;
    }
    const reads: Record<string, number> = {};
    if (user && !manage)
      for (let i = 0; ; i += 500) {
        const { data, error } = await db
          .from("church_notice_reads")
          .select("notice_id,revision")
          .order("notice_id")
          .range(i, i + 499);
        databaseError(error);
        for (const r of data || []) reads[r.notice_id] = r.revision;
        if (!data || data.length < 500) break;
      }
    return json({ rows, reads, signed: !!user, now });
  } catch (e) {
    return failure(
      e instanceof z.ZodError ? new ApiError(400, "Consulta inválida.") : e,
    );
  }
}
export async function POST(req: Request) {
  try {
    const read = new URL(req.url).searchParams.has("read");
    const user = read ? await authorize(req) : await requireOwner(req);
    const db = await memberDatabase();
    const invalid = new ApiError(
      400,
      "Revise os campos, datas, link HTTPS e anexo.",
    );
    if (Number(req.headers.get("content-length")) > 2200000) throw invalid;
    const input = (await req.json().catch(() => null)) as Record<
      string,
      unknown
    >;
    if (!input) throw invalid;
    if (read) {
      const { id, revision } = key.parse(input);
      const { error } = await db
        .from("church_notice_reads")
        .upsert({ notice_id: id, user_id: user.userId, revision });
      databaseError(error);
      return json({ ok: true });
    }
    const table = db.from("church_notices");
    if (input.action === "create") {
      const row = noticeSchema.parse(input.value);
      if (row.mime === undefined) throw invalid;
      const { error } = await table.insert(row);
      databaseError(error);
    } else {
      const { id, revision } = key.parse(input);
      const q =
        input.action === "delete"
          ? table.delete()
          : input.action === "edit"
            ? table.update(noticeSchema.parse(input.value))
            : input.action === "pin"
              ? table.update({ pinned: z.boolean().parse(input.value) })
              : input.action === "state"
                ? table.update({
                    state: z
                      .enum(["draft", "offline", "live"])
                      .parse(input.value),
                  })
                : null;
      if (!q) throw invalid;
      const { data, error } = await q
        .eq("id", id)
        .eq("revision", revision)
        .select("id");
      databaseError(error);
      if (!data?.length)
        throw new ApiError(409, "Aviso alterado. Atualize antes de continuar.");
    }
    return json({ ok: true });
  } catch (e) {
    return failure(
      e instanceof z.ZodError
        ? new ApiError(400, "Revise os campos, datas, link HTTPS e anexo.")
        : e,
    );
  }
}
