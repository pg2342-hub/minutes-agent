import { useEffect, useMemo, useState, type ReactNode } from "react";
import { api, Skeleton } from "./App";
import { Icons } from "./icons";

interface Status {
  baseUrl: string;
  redirectUri: string;
  checks: Record<"database" | "secret" | "anthropic" | "oauthId" | "oauthSecret" | "notionOauth" | "https" | "demo", boolean>;
}

const SITE = "https://pranavgudise.dev/minutes-agent";
const PROD_REDIRECT = "https://minutes-notion-agent.replit.app/oauth/callback";
const LOCAL_REDIRECT = "http://localhost:8799/oauth/callback";
const SECRETS: [string, string][] = [
  ["NOTION_OAUTH_CLIENT_ID", "The OAuth client ID from step 1"],
  ["NOTION_OAUTH_CLIENT_SECRET", "The OAuth client secret from step 1"],
  ["ANTHROPIC_API_KEY", "An Anthropic API key (console.anthropic.com, API keys)"],
  ["BASE_URL", "The app's public address: https://minutes-notion-agent.replit.app"],
  ["MINUTES_SECRET", "32+ random characters; use the one generated below"],
];

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied(null), 1400);
    } catch {
      setCopied(null);
    }
  };
  return { copied, copy };
}

function CopyValue({ label, value, copy }: { label: string; value: string; copy: (t: string) => void }) {
  return (
    <div className="prop">
      <div className="prop-key">{label}</div>
      <div className="prop-val">
        <code className="inline-code" style={{ color: "var(--ink)", wordBreak: "break-all" }}>{value}</code>
        <button className="btn btn-ghost btn-sm" onClick={() => copy(value)} aria-label={`Copy ${label}`}>
          <Icons.copy />
        </button>
      </div>
    </div>
  );
}

function Todo({ done, children }: { done: boolean | undefined; children: ReactNode }) {
  return (
    <div className={`todo ${done ? "done" : ""}`}>
      <input type="checkbox" className="box" checked={Boolean(done)} readOnly tabIndex={-1} aria-label={done ? "Done" : "Not done"} />
      <span className="todo-text">{children}</span>
    </div>
  );
}

export function Setup() {
  const [s, setS] = useState<Status | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const { copied, copy } = useCopy();
  const secret = useMemo(() => {
    const b = new Uint8Array(24);
    crypto.getRandomValues(b);
    return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  }, []);
  const load = () => api<Status>("/api/setup-status").then(setS).catch((e) => setErr(e.message));
  useEffect(() => {
    load();
  }, []);

  const c = s?.checks;
  const done = c ? Object.values(c).filter(Boolean).length : 0;
  const total = c ? Object.keys(c).length : 8;

  return (
    <main className="page">
      <div className="page-icon" aria-hidden="true">⚙️</div>
      <h1 className="page-title">Set up Minutes</h1>
      <p className="page-lede">Everything this server needs, checked live. Values are never shown here, only whether each one works.</p>

      {err && <div className="callout red"><Icons.warn /><p>{err}</p></div>}
      {!s && !err && <Skeleton label="Checking the server" />}

      {s && (
        <>
          <div className={`callout ${done === total ? "green" : "yellow"}`}>
            {done === total ? <Icons.check /> : <Icons.info />}
            <p>
              <b className="num">{done} of {total}</b> checks pass. {done === total ? "Minutes is ready: anyone can connect their workspace." : "Work down the list; each box ticks itself."}{" "}
              <button className="btn btn-ghost btn-sm" onClick={() => { setS(null); load(); }}>Check again</button>
            </p>
          </div>

          <h2 className="h2">Server</h2>
          <Todo done={c!.database}>Postgres is reachable <span className="faint">(DATABASE_URL; Replit's database sets it)</span></Todo>
          <Todo done={c!.secret}>MINUTES_SECRET is set, 32+ characters <span className="faint">(encrypts tokens, signs cookies)</span></Todo>
          <Todo done={c!.anthropic}>ANTHROPIC_API_KEY works <span className="faint">(checked with a free model lookup)</span></Todo>
          <Todo done={c!.https}>BASE_URL is the public https address <span className="faint">(now {s.baseUrl})</span></Todo>
          <Todo done={c!.demo}>The recorded demo examples are built</Todo>

          <h2 className="h2">Notion sign-in</h2>
          <Todo done={c!.oauthId}>NOTION_OAUTH_CLIENT_ID is set</Todo>
          <Todo done={c!.oauthSecret}>NOTION_OAUTH_CLIENT_SECRET is set</Todo>
          <Todo done={c!.notionOauth}>Notion accepts that client ID and secret <span className="faint">(tested with a deliberately invalid code; nobody signs in)</span></Todo>

          <h2 className="h2">1. Create the Notion connection</h2>
          <ol className="steps">
            <li>Open <a className="link" href="https://www.notion.so/profile/integrations" target="_blank" rel="noreferrer">notion.so/profile/integrations</a> and choose <b>New connection</b>.</li>
            <li>Name it Minutes. Authentication method: <b>OAuth</b>.</li>
            <li>Capabilities: Read content, Update content, Insert content, and Read user information without email.</li>
            <li>Paste these values:</li>
          </ol>
          <div className="props" style={{ borderBottom: 0 }}>
            {Array.from(new Set([s.redirectUri, PROD_REDIRECT, LOCAL_REDIRECT])).map((u, i) => (
              <CopyValue key={u} label={i === 0 ? "Redirect URIs" : ""} value={u} copy={copy} />
            ))}
            <CopyValue label="Website" value={`${SITE}/`} copy={copy} />
            <CopyValue label="Privacy policy" value={`${SITE}/privacy/`} copy={copy} />
            <CopyValue label="Terms of use" value={`${SITE}/terms/`} copy={copy} />
          </div>
          <ol className="steps" start={5}>
            <li>Save, then copy the <b>OAuth client ID</b> and <b>OAuth client secret</b> for the next step.</li>
          </ol>

          <h2 className="h2">2. Add the secrets</h2>
          <p className="muted">On Replit: Tools → Secrets. Locally: environment variables. Add each name with its value.</p>
          <div className="table-wrap">
            <table className="tv secrets">
              <thead>
                <tr>
                  <th><span className="th"><Icons.title /> Name</span></th>
                  <th><span className="th"><Icons.info /> Value</span></th>
                </tr>
              </thead>
              <tbody>
                {SECRETS.map(([name, what]) => (
                  <tr key={name} className="row">
                    <td>
                      <div className="cell">
                        <code className="inline-code" style={{ color: "var(--ink)" }}>{name}</code>
                        <button className="btn btn-ghost btn-sm" onClick={() => copy(name)} aria-label={`Copy ${name}`}><Icons.copy /></button>
                      </div>
                    </td>
                    <td><div className="cell muted">{what}</div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="callout">
            <Icons.shield />
            <div>
              <p>A fresh random value for MINUTES_SECRET, made in your browser and never sent anywhere:</p>
              <div className="code" style={{ marginTop: 8 }}>
                <span className="lang">MINUTES_SECRET</span>
                <button className="btn btn-ghost btn-sm copy" onClick={() => copy(secret)} aria-label="Copy the generated secret"><Icons.copy /></button>
                {secret}
              </div>
            </div>
          </div>

          <h2 className="h2">3. Try it</h2>
          <p className="muted">Restart the server so it reads the new secrets, check again here, then connect a workspace.</p>
          <div className="write-row">
            <a className={`btn ${c!.notionOauth ? "btn-primary" : "btn-outline"}`} href="/oauth/start"><Icons.plug /> Connect Notion</a>
          </div>
        </>
      )}
      {copied && <div className="toast" role="status">Copied</div>}
    </main>
  );
}
