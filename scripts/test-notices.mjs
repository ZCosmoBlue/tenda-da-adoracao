import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { createRequire } from "node:module";
const mod = {};
const compiled = ts.transpileModule(readFileSync("lib/notices.ts", "utf8"), {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
new Function("exports", "require", compiled)(
  mod,
  createRequire(import.meta.url),
);
const { phase, validFile, noticeSchema } = mod;
const n = {
  title: "Retorno",
  body: "Células",
  category: "Informativo",
  priority: "Normal",
  audience: "team",
  state: "live",
  starts: "2027-02-04T19:00:00-04:00",
  expires: "2027-02-04T20:00:00-04:00",
  pinned: false,
  link: "",
};
assert(noticeSchema.safeParse(n).success);
for (const patch of [
  { title: " " },
  { body: "" },
  { expires: n.starts },
  { audience: "any" },
  { created_by: "fake" },
  { link: "javascript:alert(1)" },
  { mime: "image/jpeg", payload: btoa("not a jpeg") },
])
  assert(!noticeSchema.safeParse({ ...n, ...patch }).success);
assert(
  validFile("image/jpeg", readFileSync("public/logo.jpeg").toString("base64")),
);
assert(!validFile("application/pdf", btoa("just plain text")));
assert(!validFile("image/png", "a".repeat(2097153)));
assert.equal(phase(n, Date.parse(n.starts) - 1), "Programado");
assert.equal(phase(n, Date.parse(n.starts)), "Publicado");
assert.equal(phase(n, Date.parse(n.expires)), "Expirado");
assert.equal(
  phase({ ...n, state: "offline" }, Date.parse(n.starts)),
  "Despublicado",
);
console.log("PASS: campos, links, anexos, perfis e horários de Porto Velho");
