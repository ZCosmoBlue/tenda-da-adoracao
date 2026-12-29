import { z } from "zod";
export const cats = [
  "Informativo",
  "Importante",
  "Urgente",
  "Comunicado geral",
  "Manutenção",
] as const;
export const priorities = ["Normal", "Alta", "Crítica"] as const;
export const audiences = {
  public: "Todos",
  team: "Equipe",
  owner: "Administrador",
  editor: "Editoras",
};
export const types = ["image/jpeg", "image/png", "application/pdf"] as const;
export function validFile(mime: string, data: string) {
  if (!data || data.length > 2097152) return false;
  try {
    const s = atob(data);
    if (s.length < 12 || btoa(s) !== data) return false;
    if (mime === "application/pdf")
      return s.startsWith("%PDF-") && s.trimEnd().endsWith("%%EOF");
    if (mime === "image/jpeg")
      return data.startsWith("/9j/") && s.endsWith("\xff\xd9");
    return (
      mime === "image/png" &&
      data.startsWith("iVBORw0KGgo") &&
      s.slice(-8, -4) === "IEND"
    );
  } catch {
    return false;
  }
}
export const noticeSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    body: z.string().trim().min(1).max(5000),
    category: z.enum(cats),
    priority: z.enum(priorities),
    audience: z.enum(["public", "team", "owner", "editor"]),
    state: z.enum(["draft", "live", "offline"]),
    pinned: z.boolean(),
    starts: z.string().datetime({ offset: true }),
    expires: z.string().datetime({ offset: true }).nullable(),
    link: z.union([
      z.literal(""),
      z
        .string()
        .url()
        .max(1500)
        .regex(/^https:\/\/\S+$/),
    ]),
    mime: z.enum(types).nullable().optional(),
    payload: z.string().max(2097152).nullable().optional(),
  })
  .strict()
  .refine(
    (v) => !v.expires || Date.parse(v.expires) > Date.parse(v.starts),
    "A expiração deve ser posterior à publicação.",
  )
  .refine(
    (v) => (v.mime ? validFile(v.mime, v.payload || "") : v.mime === v.payload),
    "Anexo inválido. Use JPG, PNG ou PDF de até 1,5 MiB.",
  );
export type Notice = z.infer<typeof noticeSchema> & {
  id: string;
  revision: number;
};
export function phase(n: Notice, now: number) {
  if (n.state === "draft") return "Rascunho";
  if (n.state === "offline") return "Despublicado";
  if (n.expires && Date.parse(n.expires) <= now) return "Expirado";
  return Date.parse(n.starts) > now ? "Programado" : "Publicado";
}
