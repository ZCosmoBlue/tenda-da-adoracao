import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash, webcrypto } from "node:crypto";
import vm from "node:vm";
import ts from "typescript";
import { verifyBackup, recoverySql } from "./verify-backup.mjs";
const entryId = "00000000-0000-4000-8000-000000000001",
  photoId = "00000000-0000-4000-8000-000000000002";
const bytes = Buffer.from("test fixture");
const entry = {
  id: entryId,
  kind: "album",
  title: "Teste ' de backup",
  description: "",
  date: null,
  location: "",
  status: "archived",
  created_at: "2026-11-17T12:00:00Z",
  updated_at: "2026-11-17T12:00:00Z",
};
const photo = {
  id: photoId,
  entry_id: entryId,
  object_key: entryId + "/" + photoId,
  mime: "image/jpeg",
  size: bytes.length,
  caption: "",
  sort_order: 0,
  created_at: entry.created_at,
};
let tables = {
    church_entries: [entry],
    church_photos: [photo],
    church_settings: [{ id: "church", value: {} }],
  },
  failDownload = false,
  mutate = false,
  reads = 0;
const db = {
  from: (table) => ({
    select: () => ({
      order: () => ({
        range: async (start, end) => {
          if (table === "church_entries") reads++;
          const rows = tables[table].slice(start, end + 1);
          return {
            data:
              mutate && reads > 1 && table === "church_entries"
                ? rows.map((e) => ({ ...e, title: "changed" }))
                : rows,
            error: null,
          };
        },
      }),
    }),
  }),
  storage: {
    from: () => ({
      download: async () => ({
        data: failDownload ? null : new Blob([bytes]),
        error: failDownload ? {} : null,
      }),
    }),
  },
};
const compiled = ts.transpileModule(
  readFileSync(new URL("../lib/content-backup.ts", import.meta.url), "utf8"),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  },
).outputText;
const exports = {};
vm.runInNewContext(compiled, {
  exports,
  TextEncoder,
  crypto: webcrypto,
  Uint8Array,
  btoa,
  require: (name) =>
    name.includes("security")
      ? {
          ApiError: class extends Error {
            constructor(status, message) {
              super(message);
              this.status = status;
            }
          },
        }
      : {
          PHOTO_BUCKET: "church-photos",
          databaseError: (error) => {
            if (error) throw Error("Database failure");
          },
        },
});
let backup = await exports.createContentBackup(db);
assert.equal(verifyBackup(backup).photos.length, 1);
assert.equal(
  backup.files[0].sha256,
  createHash("sha256").update(bytes).digest("hex"),
);
assert.match(recoverySql(verifyBackup(backup)), /Teste '' de backup/);
assert.match(recoverySql(verifyBackup(backup)), /ROLLBACK;/);
let damaged = structuredClone(backup);
damaged.files[0].base64 = Buffer.from("tampered").toString("base64");
assert.throws(() => verifyBackup(damaged));
damaged = structuredClone(backup);
damaged.photos[0].object_key = "../outside";
assert.throws(() => verifyBackup(damaged));
damaged = structuredClone(backup);
damaged.files = [];
assert.throws(() => verifyBackup(damaged));
failDownload = true;
await assert.rejects(exports.createContentBackup(db), /foto não pôde/);
failDownload = false;
mutate = true;
reads = 0;
await assert.rejects(exports.createContentBackup(db), /conteúdo mudou/);
mutate = false;
reads = 0;
tables.church_entries = Array.from({ length: 501 }, (_, i) => ({
  ...entry,
  id:
    i === 0
      ? entryId
      : `00000000-0000-4000-8001-${String(i).padStart(12, "0")}`,
}));
backup = await exports.createContentBackup(db);
assert.equal(backup.entries.length, 501);
assert.equal(verifyBackup(backup).entries.length, 501);
const big = Array(5).fill({ size: 8388608 });
assert.equal(exports.partition(big).length, 5);
assert.throws(() => exports.partition(Array(17).fill(big[0])), /128 MiB/);
tables.church_photos = Array.from({ length: 21 }, (_, i) => {
  const id = "00000000-0000-4000-8002-" + String(i).padStart(12, "0");
  return { ...photo, id, object_key: entryId + "/" + id, sort_order: i };
});
const first = await exports.createContentBackup(db);
assert.equal(first.parts, 2);
const last = await exports.createContentBackup(db, 1, first.revision);
assert.equal(
  verifyBackup({ ...first, files: [...first.files, ...last.files] }).photos
    .length,
  21,
);
// Exercise the actual browser download handler with mocked fetch and DOM.
const client = ts.transpileModule(
  readFileSync(
    new URL("../app/administrador/backup-control.tsx", import.meta.url),
    "utf8",
  ),
  {
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  },
).outputText;
const ui = {};
let saved;
const element = (tag, props) => ({ tag, props });
vm.runInNewContext(client, {
  exports: ui,
  Blob,
  require: () => ({
    useState: (v) => [v, () => {}],
    jsx: element,
    jsxs: element,
    Button: "button",
  }),
  fetch: async (url) => ({
    ok: true,
    json: async () => (url.includes("part=0") ? first : last),
  }),
  URL: {
    createObjectURL: (blob) => {
      saved = blob;
      return "blob:test";
    },
  },
  document: {
    body: { appendChild() {} },
    createElement: () => ({ click() {}, remove() {} }),
  },
  setTimeout() {},
});
ui.default()
  .props.children.find((child) => child?.tag === "button")
  .props.onClick();
await new Promise((resolve) => setImmediate(resolve));
assert.equal(verifyBackup(JSON.parse(await saved.text())).files.length, 21);
await assert.rejects(
  exports.createContentBackup(db, 1, "changed"),
  /entre lotes/,
);
await assert.rejects(
  exports.createContentBackup(db, 2, first.revision),
  /inválido/,
);
tables.church_photos = [{ ...photo, size: 33 * 1024 * 1024 }];
await assert.rejects(exports.createContentBackup(db), /8 MiB/);
console.log(
  "PASS: pagination, complete files, hashes, corruption/path validation, concurrent edits, download failures and size limit. Restore SQL is non-destructive and defaults to rollback.",
);
