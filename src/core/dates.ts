// Conventional date phrases, resolved in code. The model leaves a date blank when the note
// gives no exact day; these phrases do have a conventional meaning, so code fills them in,
// deterministically and testably. Anything else stays blank for the reviewer.

const DAY = 86_400_000;

function parse(iso: string): Date {
  return new Date(`${iso}T12:00:00Z`);
}

function fmt(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDays(d: Date, n: number): Date {
  return new Date(d.getTime() + n * DAY);
}

/** The Friday of the week containing `d` (weeks run Monday to Sunday). */
function fridayOf(d: Date): Date {
  const dow = (d.getUTCDay() + 6) % 7; // Monday 0 ... Sunday 6
  return addDays(d, 4 - dow);
}

function nextBusinessDay(d: Date): Date {
  let n = addDays(d, 1);
  while (n.getUTCDay() === 0 || n.getUTCDay() === 6) n = addDays(n, 1);
  return n;
}

const RULES: [RegExp, (m: Date) => Date][] = [
  [/\b(end of next week|by the end of next week|eonw)\b/, (m) => addDays(fridayOf(m), 7)],
  [/\b(end of (the |this )?week|eow|by the end of the week)\b/, (m) => fridayOf(m)],
  [/\b(end of (the |this )?month|eom|by the end of the month|month[- ]end)\b/, (m) => new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 0, 12))],
  [/\b(next business day|next working day)\b/, (m) => nextBusinessDay(m)],
  [/\b(tomorrow)\b/, (m) => addDays(m, 1)],
  [/\b(today|end of (the )?day|eod|cob)\b/, (m) => m],
];

/** A date for a conventional phrase in `text`, counted from the meeting date; null when none applies. */
export function resolveConventionalDate(text: string | null | undefined, meetingDate: string): string | null {
  if (!text) return null;
  const t = text.toLowerCase();
  const m = parse(meetingDate);
  for (const [re, fn] of RULES) {
    if (!re.test(t)) continue;
    let d = fn(m);
    if (d < m) d = addDays(d, 7); // "end of week" said on a weekend means the coming Friday
    return fmt(d);
  }
  return null;
}
