// The model step: one structured call that turns a note plus the database's state into a
// proposal. Guardrails in guard.ts run on its output before anyone sees it.

import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { SYSTEM_PROMPT, userPrompt } from "./prompt.js";
import type { Assignee, ExistingTask, MeetingNote, Usage } from "./types.js";

export const MODEL = "claude-opus-5-5";
export const DEFAULT_EFFORT = "medium" as const;
export type Effort = "low" | "medium" | "high" | "xhigh" | "max";

export const RawProposal = z.object({
  tasks: z.array(
    z.object({
      title: z.string(),
      owner: z.string().nullable(),
      due_date: z.string().nullable(),
      due_text: z.string().nullable(),
      quote: z.string(),
      confidence: z.enum(["high", "low"]),
      reviewer_note: z.string().nullable(),
    }),
  ),
  already_tracked: z.array(z.object({ quote: z.string(), existing_task_id: z.string() })),
  not_tasks: z.array(
    z.object({ quote: z.string(), kind: z.enum(["decision", "info", "done", "question", "idea", "other"]) }),
  ),
});
export type RawProposal = z.infer<typeof RawProposal>;

// $ per million tokens for claude-opus-5-5: input, output, cache write (5 min), cache read.
const PRICE = { input: 4, output: 20, cacheWrite: 5, cacheRead: 0.2 };

export function costOf(u: Usage): number {
  return (
    (u.inputTokens * PRICE.input +
      u.outputTokens * PRICE.output +
      u.cacheWriteTokens * PRICE.cacheWrite +
      u.cacheReadTokens * PRICE.cacheRead) /
    1e6
  );
}

export interface ModelResult {
  raw: RawProposal;
  usage: Usage;
  ms: number;
  stopReason: string | null;
}

export interface ProposeInput {
  note: MeetingNote;
  assignees: Assignee[];
  ownerFreeText: boolean;
  openTasks: ExistingTask[];
}

export class MinutesAgent {
  private client: Anthropic;

  constructor(
    readonly effort: Effort = DEFAULT_EFFORT,
    client?: Anthropic,
  ) {
    this.client = client ?? new Anthropic({ maxRetries: 3 });
  }

  async run(input: ProposeInput): Promise<ModelResult> {
    const started = performance.now();
    const response = await this.client.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
      output_config: { effort: this.effort, format: zodOutputFormat(RawProposal) },
      messages: [{ role: "user", content: buildUserPrompt(input) }],
    });
    const ms = performance.now() - started;
    if (response.stop_reason === "refusal") throw new Error("the model declined this note");
    if (response.stop_reason === "max_tokens") throw new Error("the model ran out of room before finishing");
    if (!response.parsed_output) throw new Error("the model's reply did not match the proposal format");
    const u = response.usage;
    return {
      raw: response.parsed_output,
      usage: {
        inputTokens: u.input_tokens,
        outputTokens: u.output_tokens,
        cacheReadTokens: u.cache_read_input_tokens ?? 0,
        cacheWriteTokens: u.cache_creation_input_tokens ?? 0,
      },
      ms,
      stopReason: response.stop_reason,
    };
  }
}

export function buildUserPrompt(input: ProposeInput): string {
  return userPrompt({
    meetingTitle: input.note.title,
    meetingDate: input.note.meetingDate,
    weekday: weekdayOf(input.note.meetingDate),
    assignees: input.assignees.map((a) => a.name),
    ownerFreeText: input.ownerFreeText,
    openTasks: input.openTasks,
    markdown: input.note.markdown,
  });
}

export function weekdayOf(isoDate: string): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  return d.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
}
