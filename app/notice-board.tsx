"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import {
  Bell,
  Pin,
  Info,
  TriangleAlert,
  Siren,
  Megaphone,
  Wrench,
  Paperclip,
  Plus,
  History,
  ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTrigger,
  DialogClose,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  cats,
  priorities,
  audiences,
  noticeSchema,
  phase,
  validFile,
  type Notice,
} from "@/lib/notices";
import "./notices.css";
const api = "/api/notices";
const format = (s: string) =>
  new Date(s).toLocaleString("pt-BR", {
    timeZone: "America/Porto_Velho",
    dateStyle: "short",
    timeStyle: "short",
  });
const local = (s: string) =>
  new Date(Date.parse(s) - 14400000).toISOString().slice(0, 16);
const options = (list: readonly string[]) =>
  list.map((x) => <option key={x}>{x}</option>);
const empty: Notice = {
  title: "",
  body: "",
  link: "",
  audience: "public",
  priority: "Normal",
  category: "Informativo",
  pinned: false,
  state: "draft",
  id: "",
  revision: 0,
  starts: "",
  expires: null,
  mime: null,
  payload: null,
};
type Log = {
  id: number;
  actor_name: string;
  actor: string;
  action: string;
  recorded_at: string;
  snapshot: Notice;
};
type Feed = {
  rows: Notice[];
  now: string;
};
async function request(url: string, input?: unknown) {
  const r = await fetch(
    url,
    input
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        }
      : { cache: "no-store" },
  );
  const d = (await r.json()) as Feed & { error?: string };
  if (!r.ok)
    throw Error(d.error || "Não foi possível concluir. Tente novamente.");
  return d;
}
function Badge({ n }: { n: Notice }) {
  const i = cats.indexOf(n.category),
    Icon = [Info, TriangleAlert, Siren, Megaphone, Wrench][i];
  return (
    <span className={"nb-tag t" + i}>
      <Icon size={15} />
      {n.category}
    </span>
  );
}
const publicationDate = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "long",
  timeZone: "America/Porto_Velho",
});
function NoticeText({ body }: { body: string }) {
  const date =
    /(\b\d{1,2}\s+de\s+(?:janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s+de\s+\d{4}\b)/i;
  return (
    <div className="nb-copy">
      {body
        .trim()
        .split(/\r?\n[ \t]*(?:\r?\n[ \t]*)+/)
        .map((paragraph, i) => (
          <p key={i}>
            {paragraph
              .split(date)
              .map((part, j) =>
                j % 2 ? <strong key={j}>{part}</strong> : part,
              )}
          </p>
        ))}
    </div>
  );
}
function Card({ n, manage = false }: { n: Notice; manage?: boolean }) {
  const src = n.payload
    ? "data:" + n.mime + ";base64," + n.payload
    : api +
      "?file=" +
      n.id +
      "&rev=" +
      n.revision +
      (manage ? "&manage=1" : "");
  return (
    <div className="nb-content">
      <div className="nb-row">
        <Badge n={n} />
        {n.pinned && (
          <span>
            <Pin size={15} /> Fixado
          </span>
        )}
        {n.priority === "Crítica" && <small>Prioridade crítica</small>}
      </div>
      <h3>{n.title}</h3>
      <time dateTime={n.starts}>
        {publicationDate.format(new Date(n.starts))}
      </time>
      <NoticeText body={n.body} />
      {n.mime &&
        (n.mime === "application/pdf" ? (
          <a download="aviso.pdf" href={src}>
            <Paperclip size={17} /> Baixar PDF
          </a>
        ) : (
          <Dialog>
            <DialogTrigger asChild>
              <button
                className="nb-zoom"
                type="button"
                aria-label={"Ampliar imagem de " + n.title}
              >
                <img
                  loading="lazy"
                  src={src}
                  alt={"Imagem do aviso " + n.title}
                />
              </button>
            </DialogTrigger>
            <DialogContent
              className="nb-lightbox"
              showCloseButton={false}
              aria-describedby={undefined}
            >
              <DialogTitle className="sr-only">{n.title}</DialogTitle>
              <DialogClose asChild>
                <button type="button" aria-label="Fechar imagem">
                  Fechar ×
                </button>
              </DialogClose>
              <img src={src} alt={"Imagem ampliada de " + n.title} />
            </DialogContent>
          </Dialog>
        ))}
      {n.link && /^https:\/\//.test(n.link) && (
        <a href={n.link} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={16} /> Abrir link · {n.link.split("/")[2]}
        </a>
      )}
    </div>
  );
}
export default function NoticeBoard({ manage = false }: { manage?: boolean }) {
  const [feed, setFeed] = useState<Feed>(),
    [error, fail] = useState(""),
    [busy, lock] = useState(false),
    [msg, notify] = useState(""),
    [search, find] = useState(""),
    [status, filter] = useState(""),
    [cat, category] = useState(""),
    [page, go] = useState(0);
  const [draft, edit] = useState<Notice | null>(null),
    [preview, show] = useState(false),
    [remove, confirm] = useState<Notice | null>(null),
    [logs, history] = useState<{
      rows: Log[];
      count: number;
      offset: number;
    } | null>(null);
  const seq = useRef(0);
  const reload = useCallback(async () => {
    const id = ++seq.current;
    try {
      const f = await request(api + (manage ? "?manage=1" : ""));
      if (id !== seq.current) return;
      setFeed(f);
      fail("");
    } catch {
      if (id === seq.current) {
        setFeed(undefined);
        fail("Não foi possível carregar os avisos.");
      }
    }
  }, [manage]);
  useEffect(() => {
    const start = setTimeout(reload, 0),
      timer = setInterval(reload, 60000);
    window.addEventListener("focus", reload);
    return () => {
      clearTimeout(start);
      clearInterval(timer);
      window.removeEventListener("focus", reload);
    };
  }, [reload]);
  useEffect(() => {
    if (!feed) return;
    const now = Date.parse(feed.now),
      next = Math.min(
        ...feed.rows
          .flatMap((n) => [Date.parse(n.starts), Date.parse(n.expires || "")])
          .filter((t) => t > now),
      );
    if (next - now < 60000) {
      const t = setTimeout(reload, next - now + 20);
      return () => clearTimeout(t);
    }
  }, [feed, reload]);
  const rows = feed?.rows || [],
    now = Date.parse(feed?.now || "");
  const matches = rows.filter(
    (n) =>
      (!status || phase(n, now) === status) &&
      (!cat || cat === n.category) &&
      (n.title + " " + n.body)
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const last = Math.max(0, Math.ceil(matches.length / 6) - 1),
    index = Math.min(page, last);
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    lock(true);
    fail("");
    notify("");
    try {
      await fn();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      lock(false);
    }
  }
  function mutate(action: string, n: Notice, value?: unknown) {
    void run(async () => {
      await request(api, { action, id: n.id, revision: n.revision, value });
      edit(null);
      confirm(null);
      show(false);
      notify(action === "delete" ? "Aviso excluído." : "Alterações salvas.");
      await reload();
    });
  }
  function open(n: Notice) {
    edit(n);
    show(false);
    fail("");
    notify("");
  }
  const formOpen = draft?.id ?? null;
  useEffect(() => {
    if (formOpen === null) return;
    document.querySelector(".nb-form")?.scrollIntoView({ block: "start" });
  }, [formOpen]);
  function change(p: Partial<Notice>) {
    edit((old) => (old ? { ...old, ...p } : null));
  }
  function save(n: Notice) {
    const value = { ...n } as Partial<Notice>;
    delete value.id;
    delete value.revision;
    if (n.id && n.mime && !n.payload) delete value.mime;
    const parsed = noticeSchema.safeParse(value);
    if (!parsed.success) {
      fail(
        "Confira título, conteúdo, link HTTPS e datas. A expiração deve ocorrer após a publicação.",
      );
      return;
    }
    mutate(n.id ? "edit" : "create", n, parsed.data);
  }
  function audit(offset = 0) {
    void run(async () => {
      const result = (await request(api + "?history=" + offset)) as unknown as {
        rows: Log[];
        count: number;
      };
      history({ ...result, offset });
    });
  }
  const feedback = error ? (
    <p role="alert" className="nb-error">
      {error}{" "}
      <button type="button" onClick={() => void reload()}>
        Recarregar
      </button>
    </p>
  ) : msg ? (
    <p role="status">{msg}</p>
  ) : null;
  const states = [
    "Publicado",
    "Programado",
    "Rascunho",
    "Expirado",
    "Despublicado",
  ];
  return (
    <section className="nb" id="avisos" aria-label="Quadro de Avisos">
      <div className="nb-row nb-heading">
        <div>
          <div className="nb-label">
            <Bell size={17} /> {manage ? "Painel da igreja" : "Comunidade"}
          </div>
          <h2>Quadro de Avisos</h2>
        </div>
        {manage ? (
          <div className="nb-row">
            <Button variant="outline" onClick={() => audit()}>
              <History /> Histórico
            </Button>
            <Button
              onClick={() =>
                open({ ...empty, starts: new Date().toISOString() })
              }
            >
              <Plus /> Novo aviso
            </Button>
          </div>
        ) : null}
      </div>
      {!remove && !logs && feedback}
      {!feed && !error && (
        <div className="nb-skeleton" role="status">
          Carregando avisos…
        </div>
      )}
      {manage && feed && (
        <>
          <div className="nb-stats">
            {[
              "Total",
              "Publicados",
              "Programados",
              "Rascunhos",
              "Expirados",
            ].map((x, i) => (
              <div key={x}>
                {x}
                <strong>
                  {i
                    ? rows.filter((n) => phase(n, now) === states[i - 1]).length
                    : rows.length}
                </strong>
              </div>
            ))}
          </div>
          <div className="nb-tools">
            <input
              type="search"
              placeholder="Pesquisar título ou conteúdo"
              aria-label="Pesquisar avisos"
              value={search}
              onChange={(e) => {
                find(e.target.value);
                go(0);
              }}
            />
            <select
              aria-label="Filtrar status"
              value={status}
              onChange={(e) => {
                filter(e.target.value);
                go(0);
              }}
            >
              <option value="">Todos os status</option>
              {options(states)}
            </select>
            <select
              aria-label="Filtrar categoria"
              value={cat}
              onChange={(e) => {
                category(e.target.value);
                go(0);
              }}
            >
              <option value="">Todas as categorias</option>
              {options(cats)}
            </select>
          </div>
        </>
      )}
      {feed && !matches.length && (
        <div className="nb-empty">
          <Megaphone size={26} />
          {rows.length
            ? "Nenhum resultado para esses filtros."
            : "Nenhum aviso por enquanto."}
        </div>
      )}
      {manage && matches.length > 0 && (
        <>
          <table>
            <thead>
              <tr>
                <th>Aviso</th>
                <th>Publicação · Porto Velho</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {matches.slice(index * 6, index * 6 + 6).map((n) => (
                <tr key={n.id}>
                  <td>
                    <strong>{n.title}</strong>
                    <div className="nb-row">
                      <Badge n={n} />
                      {n.pinned && "Fixado"}
                    </div>
                  </td>
                  <td>
                    {format(n.starts)}
                    <br />
                    {audiences[n.audience]}
                  </td>
                  <td>
                    <span className="nb-tag">{phase(n, now)}</span>
                  </td>
                  <td>
                    <fieldset disabled={busy} className="nb-row">
                      <button onClick={() => open(n)}>Editar</button>
                      <button onClick={() => mutate("pin", n, !n.pinned)}>
                        {n.pinned ? "Desafixar" : "Fixar"}
                      </button>
                      {phase(n, now) === "Expirado" ? (
                        <button onClick={() => open(n)}>Reprogramar</button>
                      ) : (
                        <button
                          onClick={() =>
                            mutate(
                              "state",
                              n,
                              n.state === "live" ? "offline" : "live",
                            )
                          }
                        >
                          {n.state === "live"
                            ? "Despublicar"
                            : Date.parse(n.starts) > now
                              ? "Programar"
                              : "Publicar"}
                        </button>
                      )}
                      <button
                        className="nb-danger"
                        onClick={() => {
                          fail("");
                          confirm(n);
                        }}
                      >
                        Excluir
                      </button>
                    </fieldset>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="nb-row nb-pages">
            <Button
              variant="outline"
              disabled={!index}
              onClick={() => go(index - 1)}
            >
              Anterior
            </Button>
            {index + 1} / {last + 1}
            <Button
              variant="outline"
              disabled={index >= last}
              onClick={() => go(index + 1)}
            >
              Próxima
            </Button>
          </div>
        </>
      )}
      {!manage && (
        <div className="nb-grid">
          {rows.map((n) => (
            <article key={n.id}>
              <Card n={n} />
            </article>
          ))}
        </div>
      )}
      {draft && (
        <form
          className="nb-form"
          onSubmit={(e) => {
            e.preventDefault();
            save(draft);
          }}
        >
          <h3>{draft.id ? "Editar aviso" : "Novo aviso"}</h3>
          <fieldset disabled={busy}>
            <label>
              Título
              <input
                required
                maxLength={120}
                value={draft.title}
                onChange={(e) => change({ title: e.target.value })}
              />
            </label>
            <label>
              Conteúdo
              <textarea
                rows={5}
                required
                maxLength={5000}
                value={draft.body}
                onChange={(e) => change({ body: e.target.value })}
              />
            </label>
            <div className="nb-fields">
              <label>
                Categoria
                <select
                  value={draft.category}
                  onChange={(e) =>
                    change({ category: e.target.value as Notice["category"] })
                  }
                >
                  {options(cats)}
                </select>
              </label>
              <label>
                Prioridade
                <select
                  value={draft.priority}
                  onChange={(e) =>
                    change({ priority: e.target.value as Notice["priority"] })
                  }
                >
                  {options(priorities)}
                </select>
              </label>
              <label>
                Público
                <select
                  value={draft.audience}
                  onChange={(e) =>
                    change({ audience: e.target.value as Notice["audience"] })
                  }
                >
                  {Object.entries(audiences).map(([v, t]) => (
                    <option value={v} key={v}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Status
                <select
                  value={draft.state}
                  onChange={(e) =>
                    change({ state: e.target.value as Notice["state"] })
                  }
                >
                  <option value="draft">Rascunho</option>
                  <option value="live">Publicar na data indicada</option>
                  <option value="offline">Despublicado</option>
                </select>
              </label>
              {(["starts", "expires"] as const).map((k) => (
                <label key={k}>
                  {k === "starts" ? "Publicação" : "Expiração opcional"} · Porto
                  Velho
                  <input
                    type="datetime-local"
                    required={k === "starts"}
                    value={draft[k] ? local(draft[k]) : ""}
                    onChange={(e) =>
                      change({
                        [k]: e.target.value
                          ? e.target.value + ":00-04:00"
                          : k === "starts"
                            ? ""
                            : null,
                      })
                    }
                  />
                </label>
              ))}
            </div>
            <label>
              <input
                type="checkbox"
                checked={draft.pinned}
                onChange={(e) => change({ pinned: e.target.checked })}
              />{" "}
              Fixar no topo
            </label>
            <label>
              Link opcional (HTTPS)
              <input
                type="url"
                pattern="https://.+"
                maxLength={1500}
                value={draft.link}
                onChange={(e) => change({ link: e.target.value })}
              />
            </label>
            <label>
              JPG ou PNG até 16 MiB (compactação automática) · PDF até 1,5 MiB
              <input
                type="file"
                accept="image/jpeg,image/png,application/pdf"
                onChange={(e) => {
                  const selected = e.target.files?.[0];
                  e.target.value = "";
                  if (selected)
                    void run(async () => {
                      let f = selected;
                      const bad = Error("Anexo inválido ou maior que 1,5 MiB.");
                      if (f.size > 16 * 1024 * 1024)
                        throw Error("Arquivo maior que 16 MiB.");
                      if (
                        f.size > 1572864 &&
                        ["image/jpeg", "image/png"].includes(f.type)
                      ) {
                        const bitmap = await createImageBitmap(f);
                        try {
                          const canvas = document.createElement("canvas"),
                            scale = Math.min(
                              1,
                              1920 / Math.max(bitmap.width, bitmap.height),
                            );
                          canvas.width = Math.max(
                            1,
                            Math.round(bitmap.width * scale),
                          );
                          canvas.height = Math.max(
                            1,
                            Math.round(bitmap.height * scale),
                          );
                          const ctx = canvas.getContext("2d");
                          if (!ctx) throw bad;
                          ctx.fillStyle = "#fff";
                          ctx.fillRect(0, 0, canvas.width, canvas.height);
                          ctx.drawImage(
                            bitmap,
                            0,
                            0,
                            canvas.width,
                            canvas.height,
                          );
                          const compressed = await new Promise<Blob>((ok, no) =>
                            canvas.toBlob(
                              (blob) => (blob ? ok(blob) : no(bad)),
                              "image/jpeg",
                              0.86,
                            ),
                          );
                          f = new File([compressed], "aviso.jpg", {
                            type: "image/jpeg",
                          });
                          notify(
                            "Imagem compactada. Confira a prévia antes de salvar.",
                          );
                        } finally {
                          bitmap.close();
                        }
                      }
                      if (f.size > 1572864) throw bad;
                      const data = await new Promise<string>(
                        (resolve, reject) => {
                          const r = new FileReader();
                          r.onload = () =>
                            resolve(String(r.result).split(",")[1]);
                          r.onerror = () => reject(bad);
                          r.readAsDataURL(f);
                        },
                      );
                      if (!validFile(f.type, data)) throw bad;
                      change({ mime: f.type as Notice["mime"], payload: data });
                    });
                }}
              />
            </label>
            {draft.mime && (
              <button
                type="button"
                onClick={() => change({ mime: null, payload: null })}
              >
                Remover anexo ({draft.mime})
              </button>
            )}
            <div className="nb-row">
              <Button
                type="button"
                variant="outline"
                onClick={() => edit(null)}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={!draft.starts}
                onClick={() => show(true)}
              >
                Prévia
              </Button>
              <Button type="submit">
                {draft.state === "draft"
                  ? "Salvar rascunho"
                  : draft.state === "offline"
                    ? "Salvar despublicado"
                    : Date.parse(draft.starts) > now
                      ? "Programar"
                      : "Salvar e publicar"}
              </Button>
            </div>
          </fieldset>
          {error && (
            <p className="nb-error" role="alert">
              {error}
            </p>
          )}
        </form>
      )}
      <Dialog
        open={!!remove || !!logs || (!!draft && preview)}
        onOpenChange={(v) => {
          if (!v) {
            confirm(null);
            history(null);
            show(false);
          }
        }}
      >
        <DialogContent className="nb-dialog">
          <DialogTitle>
            {remove
              ? "Excluir aviso?"
              : logs
                ? "Histórico de avisos"
                : "Prévia do aviso"}
          </DialogTitle>
          <DialogDescription>
            {remove
              ? "O aviso será removido. O histórico será mantido."
              : logs
                ? "Alterações mais recentes primeiro · Porto Velho"
                : "Confira o conteúdo antes de salvar."}
          </DialogDescription>
          {remove ? (
            <>
              <strong>{remove.title}</strong>
              <div className="nb-row">
                <Button variant="outline" onClick={() => confirm(null)}>
                  Cancelar
                </Button>
                <Button
                  disabled={busy}
                  variant="destructive"
                  onClick={() => mutate("delete", remove)}
                >
                  Confirmar exclusão
                </Button>
              </div>
            </>
          ) : logs ? (
            <>
              {!logs.count && "Ainda não há alterações."}
              {logs.rows.map((l) => (
                <details key={l.id}>
                  <summary>
                    {format(l.recorded_at)} ·{" "}
                    {l.action === "INSERT"
                      ? "Criação"
                      : l.action === "DELETE"
                        ? "Exclusão"
                        : "Edição"}{" "}
                    · {l.actor_name || l.actor} · {l.snapshot.title}
                  </summary>
                  <p>{l.snapshot.body}</p>
                  <small>
                    {l.snapshot.category} · {l.snapshot.priority} ·{" "}
                    {audiences[l.snapshot.audience]} ·{" "}
                    {phase(l.snapshot, Date.parse(l.recorded_at))} ·{" "}
                    {format(l.snapshot.starts)}{" "}
                    {l.snapshot.expires && " até " + format(l.snapshot.expires)}{" "}
                    {l.snapshot.pinned && "· Fixado"} {l.snapshot.link}{" "}
                    {l.snapshot.mime}
                  </small>
                </details>
              ))}
              <div className="nb-row">
                <Button
                  disabled={!logs.offset || busy}
                  onClick={() => audit(logs.offset - 10)}
                >
                  Anterior
                </Button>
                <Button
                  disabled={busy || logs.offset + 10 >= logs.count}
                  onClick={() => audit(logs.offset + 10)}
                >
                  Próxima
                </Button>
              </div>
            </>
          ) : (
            draft && <Card manage n={draft} />
          )}
          {error && <p role="alert">{error}</p>}
        </DialogContent>
      </Dialog>
    </section>
  );
}
