"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
export default function BackupControl() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [done, setDone] = useState(false);
  const [progress, setProgress] = useState("");
  async function download() {
    setBusy(true);
    setError("");
    setDone(false);
    try {
      setProgress("Preparando cópia…");
      let revision = "",
        parts = 1,
        count = 0,
        expected = 0;
      const chunks: BlobPart[] = [];
      for (let i = 0; i < parts; i++) {
        const response = await fetch(
          "/api/admin/backup?part=" + i + "&revision=" + revision,
          { method: "POST" },
        );
        const data = (await response.json()) as Awaited<
          ReturnType<typeof import("@/lib/content-backup").createContentBackup>
        > & { error?: string };
        if (!response.ok)
          throw new Error(data.error || "Não foi possível gerar o backup.");
        const { files, part, parts: total, revision: id, ...metadata } = data;
        if (
          part !== i ||
          !Number.isSafeInteger(total) ||
          total < 1 ||
          !id ||
          !Array.isArray(files) ||
          (i > 0 && (revision !== id || parts !== total))
        )
          throw Error("Cópia inconsistente. Recarregue o painel.");
        if (i === 0) {
          parts = total;
          revision = id;
          expected = metadata.photos.length;
          chunks.push(JSON.stringify(metadata).slice(0, -1) + ',"files":[');
        }
        if (files.length)
          chunks.push(
            new Blob([count ? "," : "", JSON.stringify(files).slice(1, -1)]),
          );
        count += files.length;
        setProgress("Fotos recebidas: " + count + " de " + expected);
      }
      if (count !== expected)
        throw Error("Faltam fotos na cópia. Tente novamente.");
      const blob = new Blob([...chunks, "]}"], { type: "application/json" });
      if (blob.size > 224 * 1024 * 1024)
        throw Error("Arquivo acima de 224 MiB. Solicite exportação assistida.");
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download =
        "tenda-backup-" + new Date().toISOString().slice(0, 10) + ".json";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      setDone(true);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Não foi possível gerar o backup.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="editor" aria-labelledby="backup-title">
      <h2 id="backup-title">Cópia de segurança</h2>
      <p>
        Guarde álbuns, eventos, configurações e fotos em um arquivo no seu
        computador. Inclui rascunhos e itens arquivados; não inclui senhas ou
        contas de acesso.
      </p>
      <p>
        Faça a cópia após publicar novos conteúdos e guarde outra cópia em um
        local seguro. Evite editar o site enquanto o backup é preparado.
      </p>
      <Button type="button" disabled={busy} onClick={() => void download()}>
        {busy ? progress : "Baixar backup com fotos"}
      </Button>
      {done && (
        <p role="status">
          Download solicitado. Confira o arquivo na pasta de downloads e guarde
          uma segunda cópia.
        </p>
      )}
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
      <p className="editor-hint">
        Backup manual, disponível somente ao administrador. Até 128 MiB de fotos
        por cópia, transferidas em lotes. Para galerias maiores, solicite
        exportação assistida. A restauração é assistida para evitar substituir
        publicações por engano.
      </p>
    </section>
  );
}
