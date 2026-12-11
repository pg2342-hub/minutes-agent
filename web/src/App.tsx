import { useEffect, useState, type ReactNode } from "react";
import type { Approval, Proposal, WriteResult } from "../../src/core/types";
import { Icons, Mark } from "./icons";
import { Markdown } from "./Markdown";
import { Review, fmtDate, tintFor } from "./Review";
import { Setup } from "./Setup";

export interface Example {
  id: string;
  title: string;
  meetingDate: string;
  note: string;
  owners: string[];
  existing: { title: string; owner: string | null }[];
  proposal: Proposal;
}
export interface DemoData {
  label: string;
  headline?: { launch: string; regression: string; headroom: string; p50: string; cost: string };
  examples: Example[];
}
interface Me {
  connected: boolean;
  workspace: string | null;
  oauth: boolean;
}

const RESULTS_URL = "https://pranavgudise.dev/minutes-agent/";
const REPO_URL = "https://github.com/pg2342-hub/minutes-agent";
const SAMPLE_TEAM = "Priya Shah, Marcus Lee, Dana Ortiz, Jordan Blake, Elena Ruiz";

export async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, body === undefined ? {} : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data as T;
}

type Route = "home" | "app" | "setup";

export function App() {
  const route: Route = location.pathname.startsWith("/app") ? "app" : location.pathname.startsWith("/setup") ? "setup" : "home";
  const [me, setMe] = useState<Me | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  useEffect(() => {
    api<Me>("/api/me").then(setMe).catch(() => setMe({ connected: false, workspace: null, oauth: false }));
  }, []);

  const crumb = route === "app" ? me?.workspace || "Your workspace" : route === "setup" ? "Setup" : "Try it";
  return (
    <div className="frame">
      <Sidebar route={route} me={me} open={navOpen} onClose={() => setNavOpen(false)} />
      {navOpen && <div className="scrim" onClick={() => setNavOpen(false)} />}
      <div className="main">
        <header className="topbar">
          <div className="crumbs">
            <button className="btn btn-ghost btn-sm menu-btn" aria-label="Open the sidebar" onClick={() => setNavOpen(true)}>
              <Icons.menu />
            </button>
            <span>Minutes</span>
            <span className="sep">/</span>
            <span>{crumb}</span>
          </div>
          <div className="top-actions">
            <a className="btn btn-ghost btn-sm" href={RESULTS_URL}>
              <Icons.chart /> Eval results
            </a>
            {me && !me.connected && me.oauth && (
              <a className="btn btn-outline btn-sm" href="/oauth/start">
                <Icons.plug /> Connect Notion
              </a>
            )}
          </div>
        </header>
        {route === "home" && <Home me={me} />}
        {route === "app" && <Workspace me={me} />}
        {route === "setup" && <Setup />}
      </div>
    </div>
  );
}

function Sidebar({ route, me, open, onClose }: { route: Route; me: Me | null; open: boolean; onClose: () => void }) {
  const item = (href: string, r: Route | null, icon: ReactNode, label: string) => (
    <a className="nav-item" href={href} aria-current={r === route ? "page" : undefined} onClick={onClose}>
      {icon}
      {label}
    </a>
  );
  return (
    <nav className={`side ${open ? "open" : ""}`} aria-label="Minutes">
      <div className="side-head">
        <Mark /> Minutes
      </div>
      <div className="side-nav">
        {item("/", "home", <Icons.sparkle />, "Try it")}
        {me?.connected ? item("/app", "app", <Icons.database />, me.workspace || "Your workspace") : me?.oauth ? item("/oauth/start", null, <Icons.plug />, "Connect Notion") : null}
        {item("/setup", "setup", <Icons.gear />, "Setup")}
      </div>
      <div className="side-label">About</div>
      <div className="side-nav">
        {item(RESULTS_URL, null, <Icons.chart />, "Eval results")}
        {item(REPO_URL, null, <Icons.github />, "Code on GitHub")}
        {item("https://pranavgudise.dev/minutes-agent/privacy/", null, <Icons.shield />, "Privacy")}
      </div>
      <p className="side-foot">
        Works with Notion through its public API. An independent, open-source project (MIT) by <a href="https://pranavgudise.dev">Pranav Gudise</a>; not made by Notion or Anthropic.
      </p>
    </nav>
  );
}

function Home({ me }: { me: Me | null }) {
  const [data, setData] = useState<DemoData | null>(null);
  const [view, setView] = useState<"example" | "paste">("example");
  useEffect(() => {
    fetch("/demo.json").then((r) => r.json()).then(setData).catch(() => undefined);
  }, []);
  const h = data?.headline;

  return (
    <main className="page">
      <div className="page-icon" aria-hidden="true">📝</div>
      <h1 className="page-title">Minutes</h1>
      <p className="page-lede">
        Turn a meeting note into tasks in your Notion task database, each with an owner, a due date and a link back to the note. You check the list first; nothing is written until you approve it, and nothing is written twice.
      </p>

      <div className="props">
        <Prop icon={<Icons.chart />} name="Eval">
          {h ? (
            <>
              <a className="link" href={RESULTS_URL}>
                {h.launch} meetings right on 3 runs
              </a>
              <span className="muted num">{h.p50} median, {h.cost} per note</span>
            </>
          ) : (
            <a className="link" href={RESULTS_URL}>Results page</a>
          )}
        </Prop>
        <Prop icon={<Icons.sparkle />} name="Model">
          <span className="chip t-purple">Claude Opus 5.5</span>
          <span className="muted model-why">then code checks every owner, date, quote and duplicate</span>
        </Prop>
      </div>

      {me?.connected && (
        <div className="callout blue">
          <Icons.database />
          <p>
            You're connected to {me.workspace || "your workspace"}. <a className="link" href="/app">Draft tasks from your own notes</a>.
          </p>
        </div>
      )}

      <div className="views" role="tablist" aria-label="Try it">
        <button className="view" role="tab" aria-selected={view === "example"} onClick={() => setView("example")}>
          <Icons.page /> Recorded examples
        </button>
        <button className="view" role="tab" aria-selected={view === "paste"} onClick={() => setView("paste")}>
          <Icons.pencil /> Paste a note
        </button>
      </div>
      {view === "example" ? <Examples data={data} /> : <Paste />}

      <h2 className="h2">How it works</h2>
      <ol className="steps">
        <li>Share a meeting note and your task database with Minutes, from each page's Connections menu in Notion.</li>
        <li>Claude reads the note and the open tasks on the board, then proposes tasks, each with the exact quote it came from. Code checks every owner against the database, every date, every quote and every possible duplicate.</li>
        <li>You check, edit or skip each task, then write. Each task carries a write key, so approving again never adds a second copy.</li>
      </ol>
    </main>
  );
}

function Prop({ icon, name, children, editable, className }: { icon: ReactNode; name: string; children: ReactNode; editable?: boolean; className?: string }) {
  return (
    <div className={`prop ${className ?? ""}`}>
      <div className="prop-key">
        {icon}
        {name}
      </div>
      <div className={`prop-val ${editable ? "editable" : ""}`}>{children}</div>
    </div>
  );
}

function Examples({ data }: { data: DemoData | null }) {
  const [pick, setPick] = useState(0);
  if (!data) return <Skeleton label="Loading the recorded examples" />;
  const ex = data.examples[pick];
  return (
    <div>
      <div className="props" style={{ marginTop: 6 }}>
        <Prop icon={<Icons.page />} name="Note" editable>
          <select value={pick} onChange={(e) => setPick(Number(e.target.value))} aria-label="Example note">
            {data.examples.map((e, i) => (
              <option key={e.id} value={i}>
                {e.title}
              </option>
            ))}
          </select>
        </Prop>
        <Prop icon={<Icons.calendar />} name="Meeting date">
          <span className="num">{fmtDate(ex.meetingDate)}</span>
        </Prop>
        <Prop icon={<Icons.database />} name="Task database">
          {ex.existing.length ? <span>{ex.existing.length} open task{ex.existing.length === 1 ? "" : "s"} on the board</span> : <span className="faint">Empty board</span>}
        </Prop>
      </div>
      <details className="toggle">
        <summary>
          <span className="chev"><Icons.chevron /></span> Meeting note <span className="faint num">{ex.note.split(/\s+/).length.toLocaleString()} words</span>
        </summary>
        <div className="toggle-body">
          <div className="note-body">
            <Markdown text={ex.note} />
          </div>
        </div>
      </details>
      <Review key={ex.id} proposal={ex.proposal} owners={ex.owners} />
      <p className="faint small">A real recorded run from the eval, on the seeded test workspace. The team, notes and tasks are invented.</p>
    </div>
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
    <div>
      <div className="props" style={{ marginTop: 6 }}>
        <Prop icon={<Icons.calendar />} name="Meeting date" editable>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Meeting date" />
        </Prop>
        <Prop icon={<Icons.person />} name="Team" editable>
          <input className="text-input" value={team} onChange={(e) => setTeam(e.target.value)} aria-label="Team, comma separated" />
        </Prop>
      </div>
      <textarea
        className="note-input"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        aria-label="Meeting note"
        placeholder={"Paste notes from a meeting.\n\nFor example:\nPriya will send the revised pricing page to legal by Friday.\nWe decided to keep the annual plan.\nSomeone needs to order badge readers for the second floor."}
      />
      <div className="write-row">
        <button className="btn btn-primary" disabled={busy || note.trim().length < 20} onClick={run}>
          <Icons.sparkle /> {busy ? "Reading the note…" : "Draft tasks"}
        </button>
        <span className="muted">The note goes to Claude to draft the list and is not stored. Nothing is written anywhere. Five an hour.</span>
      </div>
      {error && (
        <div className="callout red">
          <Icons.warn />
          <p>{error}</p>
        </div>
      )}
      {busy && <Skeleton label="Claude is reading the note. This takes about 5 to 15 seconds." />}
      {proposal && <Review proposal={proposal} owners={owners} />}
    </div>
  );
}

export function Skeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite">
      <div className="skeleton" aria-hidden="true">
        {[92, 76, 84, 60].map((w, i) => (
          <div key={i} className="sk" style={{ width: `${w}%` }} />
        ))}
      </div>
      <p className="faint small">{label}</p>
    </div>
  );
}

function Workspace({ me }: { me: Me | null }) {
  const [notes, setNotes] = useState<{ id: string; title: string; edited: string }[] | null>(null);
  const [dbs, setDbs] = useState<{ id: string; title: string }[]>([]);
  const [q, setQ] = useState("");
  const [noteId, setNoteId] = useState("");
  const [dbId, setDbId] = useState(() => storeGet("mn_db") ?? "");
  const [run, setRun] = useState<{ runId: string; proposal: Proposal; owners: string[] } | null>(null);
  const [results, setResults] = useState<WriteResult[] | null>(null);
  const [busy, setBusy] = useState<"" | "propose" | "write">("");
  const [error, setError] = useState<string | null>(null);
  const [starter, setStarter] = useState<{ noteTitle: string; databaseTitle: string } | null>(null);

  useEffect(() => {
    if (!me?.connected) return;
    api<{ databases: { id: string; title: string }[] }>("/api/databases").then((r) => setDbs(r.databases)).catch((e) => setError(e.message));
    // If Notion copied the starter page during sign-in, select its note and task database.
    api<{ starter: { noteId: string; noteTitle: string; dataSourceId: string; databaseTitle: string } | null }>("/api/starter")
      .then((r) => {
        if (!r.starter) return;
        setStarter(r.starter);
        setNoteId(r.starter.noteId);
        setDbId(r.starter.dataSourceId);
        setDbs((d) => (d.some((x) => x.id === r.starter!.dataSourceId) ? d : [{ id: r.starter!.dataSourceId, title: r.starter!.databaseTitle }, ...d]));
      })
      .catch(() => {});
  }, [me?.connected]);
  useEffect(() => {
    if (!me?.connected) return;
    const t = setTimeout(() => {
      api<{ pages: { id: string; title: string; edited: string }[] }>(`/api/notes?q=${encodeURIComponent(q)}`)
        .then((r) => setNotes(r.pages))
        .catch((e) => setError(e.message));
    }, 250);
    return () => clearTimeout(t);
  }, [q, me?.connected]);

  if (!me) return <main className="page"><Skeleton label="Loading" /></main>;
  if (!me.connected) {
    return (
      <main className="page">
        <div className="page-icon" aria-hidden="true">🔌</div>
        <h1 className="page-title">Connect Notion</h1>
        <p className="page-lede">Minutes needs access to a meeting note and the task database to fill. You choose exactly which pages to share on Notion's screen.</p>
        <div className="callout gray">
          <Icons.info />
          <p>No note or task database to try it on? On Notion's screen, choose <b>Use a template provided by the developer</b>. Minutes copies a sample meeting note and task database into your workspace and selects them for you.</p>
        </div>
        {me.oauth ? (
          <a className="btn btn-primary" href="/oauth/start"><Icons.plug /> Connect Notion</a>
        ) : (
          <div className="callout yellow"><Icons.warn /><p>Sign-in is not configured on this server yet. <a className="link" href="/setup">Open setup</a>.</p></div>
        )}
      </main>
    );
  }

  const db = dbs.find((d) => d.id === dbId);
  const propose = async () => {
    setBusy("propose");
    setError(null);
    setRun(null);
    setResults(null);
    storeSet("mn_db", dbId);
    try {
      const r = await api<{ runId: string; proposal: Proposal; owners: string[] }>("/api/propose", { notePageId: noteId, dataSourceId: dbId });
      setRun(r);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  };
  const write = async (approvals: Approval[]) => {
    if (!run) return;
    setBusy("write");
    setError(null);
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
    <main className="page">
      <div className="page-icon" aria-hidden="true">🗂️</div>
      <h1 className="page-title">{me.workspace || "Your workspace"}</h1>
      <p className="page-lede">Pick a meeting note and the task database to fill. Only pages you shared with Minutes show up here.</p>
      {starter && (
        <div className="callout gray">
          <Icons.info />
          <p>The sample <b>{starter.noteTitle}</b> note and <b>{starter.databaseTitle}</b> database are now in your workspace, and selected below. Press <b>Draft tasks</b> to see what Minutes proposes.</p>
        </div>
      )}

      <div className="props">
        <Prop icon={<Icons.database />} name="Task database" editable>
          <select value={dbId} onChange={(e) => setDbId(e.target.value)} aria-label="Task database">
            <option value="">Choose a database</option>
            {dbs.map((d) => (
              <option key={d.id} value={d.id}>{d.title}</option>
            ))}
          </select>
        </Prop>
        <Prop icon={<Icons.page />} name="Meeting note">
          {noteId ? <span>{notes?.find((n) => n.id === noteId)?.title}</span> : <span className="faint">Pick one below</span>}
        </Prop>
      </div>

      <div className="picker">
        <div className="picker-search">
          <Icons.page />
          <input placeholder="Search shared pages" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search shared pages" />
        </div>
        <ul className="picker-list" role="listbox" aria-label="Meeting notes">
          {notes === null && <li className="picker-empty">Loading pages…</li>}
          {notes?.length === 0 && (
            <li className="picker-empty">No pages yet. In Notion, open a meeting note, then ••• → Connections → Minutes. Sharing a page also shares the pages and databases inside it.</li>
          )}
          {notes?.map((n) => (
            <li key={n.id}>
              <button role="option" aria-selected={noteId === n.id} onClick={() => setNoteId(n.id)}>
                <Icons.page />
                <span className="grow">{n.title}</span>
                <span className="faint small num">{fmtDate(n.edited.slice(0, 10))}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="write-row">
        <button className="btn btn-primary" disabled={!noteId || !dbId || busy !== ""} onClick={propose}>
          <Icons.sparkle /> {busy === "propose" ? "Reading the note…" : "Draft tasks"}
        </button>
        <span className="muted">Nothing is written yet. You review every task first.</span>
      </div>

      {error && (
        <div className="callout red"><Icons.warn /><p>{error}</p></div>
      )}
      {busy === "propose" && <Skeleton label="Reading the note and the board, then drafting tasks." />}
      {run && <Review proposal={run.proposal} owners={run.owners} databaseName={db?.title} onWrite={write} writing={busy === "write"} results={results} />}

      <h2 className="h2">Your data</h2>
      <p className="muted">
        Minutes keeps your Notion access token (encrypted), and for each run the timings, the cost, and the proposed task titles with their quotes for 30 days. It never stores the full note.
      </p>
      <DeleteData />
    </main>
  );
}

function DeleteData() {
  const [state, setState] = useState<"idle" | "confirm" | "done">("idle");
  if (state === "done")
    return (
      <div className="callout green"><Icons.check /><p>Deleted. Minutes no longer has access to your workspace.</p></div>
    );
  return state === "idle" ? (
    <button className="btn btn-danger" onClick={() => setState("confirm")}>Delete my data</button>
  ) : (
    <div className="callout red">
      <Icons.warn />
      <div>
        <p>This removes your token, every run log and write record, and revokes Minutes's access in Notion. Tasks already written stay in your database.</p>
        <div className="write-row" style={{ margin: "10px 0 0" }}>
          <button className="btn btn-danger" onClick={async () => { await api("/api/delete-my-data", {}); setState("done"); }}>Yes, delete everything</button>
          <button className="btn btn-ghost" onClick={() => setState("idle")}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

function storeGet(k: string): string | null {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function storeSet(k: string, v: string) {
  try {
    localStorage.setItem(k, v);
  } catch {
    // storage blocked: the choice is just not remembered
  }
}
