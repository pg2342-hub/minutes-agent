import { useMemo, useState } from "react";
import type { Approval, Flag, Proposal, ProposedTask, WriteResult } from "../../src/core/types";
import { Icons } from "./icons";

const FLAG_TEXT: Record<Flag, string> = {
  owner_unknown: "Owner not in this database",
  owner_ambiguous: "Name fits two people",
  no_owner: "No owner",
  due_before_meeting: "Date is before the meeting",
  quote_not_in_note: "Quote not in the note",
  not_clearly_agreed: "May not be agreed",
  nobody_took_it: "Nobody took this on",
  split_from_each: "Copied for each person",
};
// Flags that are doubts (orange) versus plain information (gray).
const DOUBT = new Set<Flag>(["owner_unknown", "quote_not_in_note", "due_before_meeting", "not_clearly_agreed", "nobody_took_it"]);

const TINTS = ["t-blue", "t-green", "t-purple", "t-pink", "t-orange", "t-yellow", "t-brown", "t-red"];
export function tintFor(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TINTS[h % TINTS.length];
}

export function fmtDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(`${iso}T12:00:00Z`);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

interface Draft {
  checked: boolean;
  title: string;
  owner: string | null;
  due: string | null;
}

export function Review(props: {
  proposal: Proposal;
  owners: string[];
  databaseName?: string;
  /** Missing in the demo: the action then explains that writing needs a connected workspace. */
  onWrite?: (approvals: Approval[]) => Promise<void>;
  writing?: boolean;
  results?: WriteResult[] | null;
  connectHref?: string;
}) {
  const { proposal, owners } = props;
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(proposal.tasks.map((t) => [t.id, { checked: t.preselected, title: t.title, owner: t.owner, due: t.due }])),
  );
  const locked = Boolean(props.results);
  const checked = proposal.tasks.filter((t) => drafts[t.id]?.checked);
  const resultFor = useMemo(() => new Map((props.results ?? []).map((r) => [r.taskId, r])), [props.results]);
  const set = (id: string, patch: Partial<Draft>) => setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } }));
  const allOn = proposal.tasks.length > 0 && checked.length === proposal.tasks.length;

  const approvals = (): Approval[] =>
    checked.map((t) => {
      const d = drafts[t.id];
      const a: Approval = { taskId: t.id };
      if (d.title !== t.title) a.title = d.title;
      if (d.owner !== t.owner) a.owner = d.owner;
      if (d.due !== t.due) a.due = d.due;
      return a;
    });

  const created = (props.results ?? []).filter((r) => r.status === "created").length;

  return (
    <section aria-label="Proposed tasks">
      <div className="views views-bar">
        <span className="view" aria-current="true">
          <Icons.table /> Proposed tasks
          <span className="faint num">{proposal.tasks.length}</span>
        </span>
        {!locked && proposal.tasks.length > 0 && (
          <span className="views-action">
            {props.onWrite ? (
              <button className="btn btn-primary btn-sm" disabled={checked.length === 0 || props.writing} onClick={() => props.onWrite!(approvals())}>
                {props.writing ? "Writing…" : `Write ${checked.length} task${checked.length === 1 ? "" : "s"}${props.databaseName ? ` to ${props.databaseName}` : ""}`}
              </button>
            ) : (
              <a className="btn btn-primary btn-sm" href={props.connectHref ?? "/oauth/start"}>
                <Icons.plug /> Connect Notion to write
              </a>
            )}
          </span>
        )}
      </div>

      {proposal.tasks.length === 0 ? (
        <div className="callout" style={{ marginTop: 12 }}>
          <Icons.info />
          <p>No new tasks in this note. {proposal.alreadyTracked.length ? "Everything it asks for is already on the board." : "It reads as updates and decisions only."}</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="tv">
            <colgroup>
              <col className="c-check" />
              <col />
              <col className="c-owner" />
              <col className="c-due" />
              <col className="c-flags" />
            </colgroup>
            <thead>
              <tr>
                <th className="c-check">
                  <div className="cell center" style={{ padding: 0 }}>
                    <input
                      type="checkbox"
                      className="box"
                      aria-label={allOn ? "Uncheck all tasks" : "Check all tasks"}
                      checked={allOn}
                      disabled={locked}
                      onChange={(e) => setDrafts((d) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, { ...v, checked: e.target.checked }])))}
                    />
                  </div>
                </th>
                <th><span className="th"><Icons.title /> Task</span></th>
                <th><span className="th"><Icons.person /> Owner</span></th>
                <th><span className="th"><Icons.calendar /> Due</span></th>
                <th><span className="th"><Icons.flag /> Flags</span></th>
              </tr>
            </thead>
            <tbody>
              {proposal.tasks.map((t) => (
                <Row key={t.id} task={t} draft={drafts[t.id]} owners={owners} locked={locked} result={resultFor.get(t.id)} onChange={(p) => set(t.id, p)} />
              ))}
            </tbody>
          </table>
          <div className="table-foot">
            <span className="num">{checked.length} of {proposal.tasks.length} checked</span>
            <span>Click any cell to edit it</span>
          </div>
        </div>
      )}

      {!locked && proposal.tasks.length > 0 && (
        <div className="callout write-note">
          <Icons.shield />
          <p>
            Nothing is written until you {props.onWrite ? "press Write" : "connect Notion and press Write"}. Tasks with an orange flag start unchecked. A gray flag, like a missing owner, is a note: the task is written with that field blank for you to fill in.
          </p>
        </div>
      )}
      {locked && (
        <div className="callout green" style={{ marginTop: 14 }}>
          <Icons.check />
          <p>
            {created} task{created === 1 ? "" : "s"} written{props.databaseName ? ` to ${props.databaseName}` : ""}. Approving the same tasks again writes nothing: each one carries a write key.
          </p>
        </div>
      )}

      <p className="meta-line num">
        <span>{(proposal.totalMs / 1000).toFixed(1)} s</span>
        <span>${proposal.costUsd.toFixed(3)}</span>
        <span>Claude Opus 5.5, then code checks</span>
      </p>

      {proposal.alreadyTracked.length > 0 && (
        <details className="toggle" open>
          <summary>
            <span className="chev"><Icons.chevron /></span> Already on the board, not added again <span className="faint num">{proposal.alreadyTracked.length}</span>
          </summary>
          <div className="toggle-body">
            {proposal.alreadyTracked.map((a) => (
              <div key={a.existingTaskId} className="todo">
                <Icons.page />
                <span className="todo-text">
                  {a.existingTitle} <span className="faint small">{a.foundBy === "code" ? "caught by the duplicate check" : "matched by the agent"}</span>
                </span>
              </div>
            ))}
          </div>
        </details>
      )}

      {proposal.notTasks.length > 0 && (
        <details className="toggle">
          <summary>
            <span className="chev"><Icons.chevron /></span> Read as not tasks <span className="faint num">{proposal.notTasks.length}</span>
          </summary>
          <div className="toggle-body">
            {proposal.notTasks.map((n, i) => (
              <div key={i} className="todo">
                <span className="chip t-gray">{n.kind}</span>
                <span className="todo-text muted">{n.quote}</span>
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}

function Row(props: { task: ProposedTask; draft: Draft; owners: string[]; locked: boolean; result?: WriteResult; onChange: (p: Partial<Draft>) => void }) {
  const { task, draft, owners, locked, result } = props;
  const ownerOptions = draft.owner && !owners.includes(draft.owner) ? [draft.owner, ...owners] : owners;
  return (
    <tr className={`row ${draft.checked ? "" : "off"}`}>
      <td className="c-check">
        <div className="cell center">
          <input type="checkbox" className="box" checked={draft.checked} disabled={locked} aria-label={`Write "${draft.title}"`} onChange={(e) => props.onChange({ checked: e.target.checked })} />
        </div>
      </td>
      <td>
        <div className="cell cell-edit">
          <textarea className="title-input" rows={1} value={draft.title} disabled={locked} aria-label="Task title" onChange={(e) => props.onChange({ title: e.target.value.replace(/\n/g, " ") })} />
          <p className="quote">{task.quote}</p>
          {result &&
            (result.status === "created" && result.url ? (
              <a className="result created" href={result.url} target="_blank" rel="noreferrer">
                <Icons.check /> Written, open in Notion
              </a>
            ) : (
              <span className={`result ${result.status === "skipped_already_written" ? "skipped" : "failed"}`}>
                {result.status === "skipped_already_written" ? "Already written earlier, skipped" : `Not written: ${result.error}`}
              </span>
            ))}
        </div>
      </td>
      <td className="c-owner">
        <div className="cell cell-edit">
          {draft.owner ? <span className={`chip ${tintFor(draft.owner)}`}>{draft.owner}</span> : <span className="chip empty empty-ph">Empty</span>}
          {owners.length > 0 ? (
            <select className="overlay-select" value={draft.owner ?? ""} disabled={locked} aria-label="Owner" onChange={(e) => props.onChange({ owner: e.target.value || null })}>
              <option value="">No owner</option>
              {ownerOptions.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      </td>
      <td className="c-due">
        <div className="cell cell-edit">
          {draft.due ? <span className="num">{fmtDate(draft.due)}</span> : <span className="faint empty-ph">Empty</span>}
          <input type="date" className="overlay-select" value={draft.due ?? ""} disabled={locked} aria-label="Due date" onChange={(e) => props.onChange({ due: e.target.value || null })} />
          {task.dueText && <div className="why">“{task.dueText}”</div>}
        </div>
      </td>
      <td className="c-flags">
        <div className="cell">
          <div className="flags">
            {task.flags.map((f) => (
              <span key={f} className={`chip ${DOUBT.has(f) ? "t-orange" : "t-gray"}`}>
                {FLAG_TEXT[f]}
              </span>
            ))}
          </div>
          {task.reviewerNote && <div className="why">{task.reviewerNote}</div>}
        </div>
      </td>
    </tr>
  );
}
