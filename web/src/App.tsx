import { useEffect, useState } from "react";
import type { Approval, Proposal, WriteResult } from "../../src/core/types";
import { Review } from "./Review";

interface Example {
  id: string;
  title: string;
  meetingDate: string;
  note: string;
  owners: string[];
  existing: { title: string; owner: string | null }[];
  proposal: Proposal;
}

const SAMPLE_TEAM = "Priya Shah, Marcus Lee, Dana Ortiz, Jordan Blake, Elena Ruiz";

async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, body === undefined ? {} : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data as T;
}

function Header({ connected }: { connected: boolean }) {
  return (
    <header className="app-top">
      <a className="brand" href="/">
        <img src="/favicon.svg" alt="" width={22} height={22} /> Minutes
      </a>
      <nav>
        <a href="https://pranavgudise.dev/minutes-agent/">Eval results</a>
        {connected ? <a href="/app">Your workspace</a> : <a className="btn btn-sm" href="/oauth/start">Connect Notion</a>}
      </nav>
    </header>
  );
}

export function Home() {
  const [me, setMe] = useState<{ connected: boolean; oauth: boolean }>({ connected: false, oauth: true });
  const [examples, setExamples] = useState<Example[]>([]);
  const [pick, setPick] = useState(0);
  const [mode, setMode] = useState<"example" | "paste">("example");

  useEffect(() => {
    api<{ connected: boolean; oauth: boolean }>("/api/me").then(setMe).catch(() => undefined);
    fetch("/demo.json").then((r) => r.json()).then((d) => setExamples(d.examples)).catch(() => undefined);
  }, []);

  const ex = examples[pick];
  return (
    <>
      <Header connected={me.connected} />
      <main>
        <section className="lead">
          <h1>Minutes</h1>
          <p>
            Minutes reads a meeting note in Notion and drafts the follow-up tasks for your task database, with an owner, a due date and a link
            back to the note. You check the list before anything is written. Work that is already on the board is not added twice.
          </p>
        </section>

        <div className="seg" role="radiogroup" aria-label="Demo mode">
          <button role="radio" aria-checked={mode === "example"} onClick={() => setMode("example")}>
            Recorded examples
          </button>
          <button role="radio" aria-checked={mode === "paste"} onClick={() => setMode("paste")}>
            Paste your own note
          </button>
        </div>

        {mode === "example" ? (
          <section className="workspace">
            <div className="pane pane-note">
              <label className="field">
                <span className="mono">Example note</span>
                <select value={pick} onChange={(e) => setPick(Number(e.target.value))}>
                  {examples.map((e, i) => (
                    <option key={e.id} value={i}>
                      {e.title}
                    </option>
                  ))}
                </select>
              </label>
              {ex && (
                <>
                  <p className="mono muted small">Meeting date {ex.meetingDate} · invented team, written for this demo</p>
                  <pre className="note">{ex.note}</pre>
                  {ex.existing.length > 0 && (
                    <div className="aside-list">
                      <h3>Already in the task database</h3>
                      <ul>
                        {ex.existing.map((t) => (
                          <li key={t.title}>
                            {t.title} <span className="muted">{t.owner ?? ""}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </div>
            <div className="pane pane-review">
              {ex ? <Review key={ex.id} proposal={ex.proposal} owners={ex.owners} /> : <p className="muted">Loading examples…</p>}
              <p className="muted small">A real run, recorded during the eval, on the seeded test workspace.</p>
            </div>
          </section>
        ) : (
          <Paste />
        )}
      </main>
      <Footer />
    </>
  );
}

function Paste() {
  const [note, setNote] = useState("");
  const [team, setTeam] = useState(SAMPLE_TEAM);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const owners = team.split(",").map((s) => s.trim()).filter(Boolean);

  const run = async () => {
    setBusy(true);
    setError(null);
    setProposal(null);
    try {
      const r = await api<{ proposal: Proposal }>("/api/demo/preview", { note, meetingDate: date, team: owners });
      setProposal(r.proposal);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="workspace">
      <div className="pane pane-note">
        <label className="field">
          <span className="mono">Meeting note</span>
          <textarea rows={14} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Paste notes from a meeting. Don't paste anything confidential: this preview runs on a public demo." />
        </label>
        <div className="row">
          <label className="field grow">
            <span className="mono">Team (comma separated)</span>
            <input value={team} onChange={(e) => setTeam(e.target.value)} />
          </label>
          <label className="field">
            <span className="mono">Meeting date</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>
        <button className="btn" disabled={busy || note.trim().length < 20} onClick={run}>
          {busy ? "Reading the note…" : "Draft tasks"}
        </button>
        <p className="muted small">Five previews an hour. The note is sent to Claude to draft the list and is not stored. Nothing is written anywhere.</p>
      </div>
      <div className="pane pane-review">
        {error && <p className="error">{error}</p>}
        {busy && <p className="muted pulse">Claude is reading the note. This takes about 10 to 20 seconds.</p>}
        {proposal ? <Review proposal={proposal} owners={owners} /> : !busy && <p className="muted">The proposed tasks show up here.</p>}
      </div>
    </section>
  );
}

export function Workspace() {
  const [me, setMe] = useState<{ connected: boolean; workspace: string | null } | null>(null);
  const [notes, setNotes] = useState<{ id: string; title: string; edited: string }[]>([]);
  const [dbs, setDbs] = useState<{ id: string; title: string }[]>([]);
  const [q, setQ] = useState("");
  const [noteId, setNoteId] = useState("");
  const [dbId, setDbId] = useState(() => localStorageGet("mn_db") ?? "");
  const [run, setRun] = useState<{ runId: string; proposal: Proposal; owners: string[] } | null>(null);
  const [results, setResults] = useState<WriteResult[] | null>(null);
  const [busy, setBusy] = useState<"" | "propose" | "write">("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ connected: boolean; workspace: string | null }>("/api/me").then(setMe);
  }, []);
  useEffect(() => {
    if (!me?.connected) return;
    api<{ databases: { id: string; title: string }[] }>("/api/databases").then((r) => setDbs(r.databases)).catch((e) => setError(e.message));
  }, [me?.connected]);
  useEffect(() => {
    if (!me?.connected) return;
    const t = setTimeout(() => {
      api<{ pages: { id: string; title: string; edited: string }[] }>(`/api/notes?q=${encodeURIComponent(q)}`).then((r) => setNotes(r.pages)).catch((e) => setError(e.message));
    }, 250);
    return () => clearTimeout(t);
  }, [q, me?.connected]);

  if (!me) return null;
  if (!me.connected) {
    location.href = "/";
    return null;
  }

  const propose = async () => {
    setBusy("propose");
    setError(null);
    setRun(null);
    setResults(null);
    localStorageSet("mn_db", dbId);
    try {
      const r = await api<{ runId: string; proposal: Proposal; owners: string[] }>("/api/propose", { notePageId: noteId, dataSourceId: dbId });
      setRun({ runId: r.runId, proposal: r.proposal, owners: r.owners });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  const write = async (approvals: Approval[]) => {
    if (!run) return;
    setBusy("write");
    try {
      const r = await api<{ results: WriteResult[] }>("/api/apply", { runId: run.runId, approvals });
      setResults(r.results);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  return (
    <>
      <Header connected />
      <main>
        <section className="lead">
          <h1>{me.workspace || "Your workspace"}</h1>
          <p>Pick a meeting note and the task database to fill. Only pages you shared with Minutes show up here.</p>
        </section>
        <section className="workspace">
          <div className="pane pane-note">
            <label className="field">
              <span className="mono">Meeting note</span>
              <input placeholder="Search pages" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
            <ul className="picker" role="listbox" aria-label="Meeting notes">
              {notes.map((n) => (
                <li key={n.id}>
                  <button role="option" aria-selected={noteId === n.id} onClick={() => setNoteId(n.id)}>
                    {n.title}
                    <span className="mono muted small">{n.edited.slice(0, 10)}</span>
                  </button>
                </li>
              ))}
              {notes.length === 0 && <li className="muted small">No pages yet. In Notion, open a page, then ••• → Connections → Minutes.</li>}
            </ul>
            <label className="field">
              <span className="mono">Task database</span>
              <select value={dbId} onChange={(e) => setDbId(e.target.value)}>
                <option value="">Choose a database</option>
                {dbs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn" disabled={!noteId || !dbId || busy !== ""} onClick={propose}>
              {busy === "propose" ? "Reading the note…" : "Draft tasks"}
            </button>
          </div>
          <div className="pane pane-review">
            {error && <p className="error">{error}</p>}
            {busy === "propose" && <p className="muted pulse">Reading the note and the database, then drafting tasks.</p>}
            {run ? (
              <Review proposal={run.proposal} owners={run.owners} onWrite={write} writing={busy === "write"} results={results} />
            ) : (
              busy === "" && <p className="muted">The proposed tasks show up here for you to check.</p>
            )}
          </div>
        </section>
        <section className="danger">
          <h2>Your data</h2>
          <p className="small">
            Minutes keeps your Notion access token (encrypted), and for each run the numbers plus the proposed task titles and quotes for 30
            days. It never stores the full note. Deleting removes all of it and revokes Minutes's access in Notion.
          </p>
          <DeleteButton />
        </section>
      </main>
      <Footer />
    </>
  );
}

function DeleteButton() {
  const [state, setState] = useState<"idle" | "confirm" | "done">("idle");
  if (state === "done") return <p className="small">Deleted. Minutes no longer has access to your workspace.</p>;
  return state === "idle" ? (
    <button className="btn btn-quiet" onClick={() => setState("confirm")}>
      Delete my data
    </button>
  ) : (
    <div className="row">
      <button
        className="btn btn-danger"
        onClick={async () => {
          await api("/api/delete-my-data", {});
          setState("done");
        }}
      >
        Yes, delete everything
      </button>
      <button className="btn btn-quiet" onClick={() => setState("idle")}>
        Cancel
      </button>
    </div>
  );
}

function Footer() {
  return (
    <footer className="app-foot small muted">
      <a href="https://pranavgudise.dev/minutes-agent/privacy/">Privacy</a>
      <a href="https://pranavgudise.dev/minutes-agent/terms/">Terms</a>
      <a href="https://github.com/pg2342-hub/minutes-agent">Code on GitHub</a>
      <span>Built by Pranav Gudise · uses the public Notion API</span>
    </footer>
  );
}

function localStorageGet(k: string): string | null {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function localStorageSet(k: string, v: string) {
  try {
    localStorage.setItem(k, v);
  } catch {
    // storage blocked: the choice is just not remembered
  }
}
