import { requireOwner, failure } from "@/lib/security";
import { memberDatabase } from "@/lib/storage";
import { createContentBackup } from "@/lib/content-backup";
export async function POST(request: Request) {
  try {
    await requireOwner(request);
    const params = new URL(request.url).searchParams;
    const backup = await createContentBackup(
      await memberDatabase(),
      Number(params.get("part")),
      params.get("revision"),
    );
    if (backup.parts > 1 && !params.has("part"))
      return Response.json(
        { error: "Atualize o painel para baixar em lotes." },
        { status: 409 },
      );
    return Response.json(backup, {
      headers: {
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return failure(error);
  }
}
