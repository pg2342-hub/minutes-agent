// Renders a meeting note as Notion-style blocks. Builds React elements only (never innerHTML),
// so a pasted note cannot inject markup. Covers what notes use: headings, bullets, numbered
// items, to-dos, quotes, tables, bold and strikethrough.
import type { ReactNode } from "react";

function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|~~([^~]+)~~/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(m[1] !== undefined ? <b key={`${key}b${i++}`}>{m[1]}</b> : <s key={`${key}s${i++}`}>{m[2]}</s>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ text }: { text: string }) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const k = `l${i}`;
    if (/^\s*\|.*\|\s*$/.test(line)) {
      const rows: string[][] = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
        if (!/^\s*\|[\s:|-]+\|\s*$/.test(lines[i])) rows.push(lines[i].trim().slice(1, -1).split("|").map((c) => c.trim()));
        i++;
      }
      const [head, ...body] = rows;
      blocks.push(
        <table key={k}>
          <thead><tr>{head.map((c, j) => <th key={j}>{inline(c, `${k}h${j}`)}</th>)}</tr></thead>
          <tbody>{body.map((r, ri) => <tr key={ri}>{r.map((c, j) => <td key={j}>{inline(c, `${k}r${ri}c${j}`)}</td>)}</tr>)}</tbody>
        </table>,
      );
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const items: ReactNode[] = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
        const l = lines[i];
        const todo = /^\s*[-*]\s+\[( |x)\]\s+(.*)$/i.exec(l);
        if (todo) {
          items.push(
            <li key={i} className="md-todo">
              <input type="checkbox" className="box" checked={todo[1].toLowerCase() === "x"} readOnly tabIndex={-1} aria-label="To-do" />
              <span>{inline(todo[2], `t${i}`)}</span>
            </li>,
          );
        } else {
          items.push(<li key={i}>{inline(l.replace(/^\s*([-*]|\d+\.)\s+/, ""), `i${i}`)}</li>);
        }
        i++;
      }
      blocks.push(<ul key={k}>{items}</ul>);
      continue;
    }
    const h = /^(#{1,3})\s+(.*)$/.exec(line);
    if (h) blocks.push(h[1].length === 1 ? <h3 key={k}>{inline(h[2], k)}</h3> : <h4 key={k}>{inline(h[2], k)}</h4>);
    else if (/^\s*>\s?/.test(line)) blocks.push(<blockquote key={k}>{inline(line.replace(/^\s*>\s?/, ""), k)}</blockquote>);
    else blocks.push(<p key={k}>{inline(line, k)}</p>);
    i++;
  }
  return <div className="note-md">{blocks}</div>;
}
