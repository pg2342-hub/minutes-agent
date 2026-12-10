import { useMemo, useState } from "react";
import type { Approval, Flag, Proposal, ProposedTask, WriteResult } from "../../src/core/types";

const FLAG_TEXT: Record<Flag, string> = {
  owner_unknown: "Owner not in this database",
  owner_ambiguous: "Name fits more than one person",
  no_owner: "No owner named",
  due_before_meeting: "Date is before the meeting",
  quote_not_in_note: "Quote not found in the note",
  not_clearly_agreed: "May not have been agreed",
  nobody_took_it: "Nobody took this on in the note",
  split_from_each: "Copied for the second person",
};

interface Draft {
  checked: boolean;
  title: string;
  owner: string | null;
  due: string | null;
}

export function Review(props: {
  proposal: Proposal;
  owners: string[];
  /** Missing in the demo: the write button explains that writing needs a connected workspace. */
  onWrite?: (approvals: Approval[]) => Promise<void>;
  writing?: boolean;
  results?: WriteResult[] | null;
  writeLabel?: string;
}) {
  const { proposal, owners } = props;
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(proposal.tasks.map((t) => [t.id, { checked: t.preselected, title: t.title, owner: t.owner, due: t.due }])),
  );
  const checked = proposal.tasks.filter((t) => drafts[t.id]?.checked);
  const resultFor = useMemo(() => new Map((props.results ?? []).map((r) => [r.taskId, r])), [props.results]);

  const set = (id: string, patch: Partial<Draft>) => setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } }));
  const setAll = (value: boolean) =>
    setDrafts((d) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, { ...v, checked: value }])));

  const approvals = (): Approval[] =>
    checked.map((t) => {
      const d = drafts[t.id];
      const a: Approval = { taskId: t.id };
      if (d.title !== t.title) a.title = d.title;
      if (d.owner !== t.owner) a.owner = d.owner;
      if (d.due !== t.due) a.due = d.due;
      return a;
    });

  return (
    <div className="review">
      <div className="review-head">
        <div>
          <h2 className="review-title">
            {proposal.tasks.length === 0 ? "No new tasks in this note" : `${proposal.tasks.length} proposed task${proposal.tasks.length === 1 ? "" : "s"}`}
          </h2>
          <p className="review-meta">
            {(proposal.totalMs / 1000).toFixed(1)} s · ${proposal.costUsd.toFixed(3)} · Claude Opus 5.5
          </p>
        </div>
        {proposal.tasks.length > 1 && !props.results && (
          <div className="seg" role="group" aria-label="Select tasks">
            <button type="button" onClick={() => setAll(true)}>Check all</button>
            <button type="button" onClick={() => setAll(false)}>Clear</button>
          </div>
        )}
      </div>

      <ul className="tasks">
        {proposal.tasks.map((t) => (
          <TaskRow
            key={t.id}
            task={t}
            draft={drafts[t.id]}
            owners={owners}
            locked={Boolean(props.results)}
            result={resultFor.get(t.id)}
            onChange={(patch) => set(t.id, patch)}
          />
        ))}
      </ul>

      {proposal.alreadyTracked.length > 0 && (
        <section className="aside-list">
          <h3>Already in the database, not added again</h3>
          <ul>
            {proposal.alreadyTracked.map((a) => (
              <li key={a.existingTaskId}>
                {a.existingTitle} <span className="mono muted">{a.foundBy === "code" ? "caught by the duplicate check" : "matched by the agent"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {proposal.notTasks.length > 0 && (
        <details className="aside-list">
          <summary>Skipped {proposal.notTasks.length} item{proposal.notTasks.length === 1 ? "" : "s"} that are not tasks</summary>
          <ul>
            {proposal.notTasks.map((n, i) => (
              <li key={i}>
                <span className="chip">{n.kind}</span> {n.quote}
              </li>
            ))}
          </ul>
        </details>
      )}

      {!props.results && proposal.tasks.length > 0 && (
        <div className="write-bar">
          {props.onWrite ? (
            <button className="btn" disabled={checked.length === 0 || props.writing} onClick={() => props.onWrite!(approvals())}>
              {props.writing ? "Writing…" : `Write ${checked.length} task${checked.length === 1 ? "" : "s"} to Notion`}
            </button>
          ) : (
            <a className="btn" href="/oauth/start">
              {props.writeLabel ?? "Connect Notion to write these"}
            </a>
          )}
          <span className="muted small">Nothing is written until you press this. Flagged tasks start unchecked.</span>
        </div>
      )}
    </div>
  );
}

function TaskRow(props: {
  task: ProposedTask;
  draft: Draft;
  owners: string[];
  locked: boolean;
  result?: WriteResult;
  onChange: (p: Partial<Draft>) => void;
}) {
  const { task, draft, owners, locked, result } = props;
  const ownerOptions = draft.owner && !owners.includes(draft.owner) ? [draft.owner, ...owners] : owners;
  return (
    <li className={`task ${draft.checked ? "is-on" : ""} ${task.flags.length ? "is-flagged" : ""}`}>
      <label className="task-check">
        <input type="checkbox" checked={draft.checked} disabled={locked} onChange={(e) => props.onChange({ checked: e.target.checked })} />
        <span className="sr-only">Write this task</span>
      </label>
      <div className="task-body">
        <input
          className="task-title"
          value={draft.title}
          disabled={locked}
          aria-label="Task title"
          onChange={(e) => props.onChange({ title: e.target.value })}
        />
        <div className="task-fields">
          <label>
            <span className="mono">Owner</span>
            {owners.length ? (
              <select value={draft.owner ?? ""} disabled={locked} onChange={(e) => props.onChange({ owner: e.target.value || null })}>
                <option value="">No owner</option>
                {ownerOptions.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            ) : (
              <input value={draft.owner ?? ""} disabled={locked} placeholder="No owner" onChange={(e) => props.onChange({ owner: e.target.value || null })} />
            )}
          </label>
          <label>
            <span className="mono">Due</span>
            <input type="date" value={draft.due ?? ""} disabled={locked} onChange={(e) => props.onChange({ due: e.target.value || null })} />
          </label>
          {task.dueText && <span className="muted small">“{task.dueText}”</span>}
        </div>
        <blockquote className="task-quote">{task.quote}</blockquote>
        {(task.flags.length > 0 || task.reviewerNote) && (
          <div className="task-flags">
            {task.flags.map((f) => (
              <span key={f} className="chip chip-flag">
                {FLAG_TEXT[f]}
              </span>
            ))}
            {task.reviewerNote && <span className="muted small">{task.reviewerNote}</span>}
          </div>
        )}
        {result && (
          <div className={`task-result mono ${result.status}`}>
            {result.status === "created" && result.url ? (
              <a href={result.url} target="_blank" rel="noreferrer">
                Written · open in Notion
              </a>
            ) : result.status === "skipped_already_written" ? (
              "Already written earlier, skipped"
            ) : (
              `Not written: ${result.error}`
            )}
          </div>
        )}
      </div>
    </li>
  );
}
