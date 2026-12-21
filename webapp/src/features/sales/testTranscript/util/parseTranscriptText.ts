// Copyright (c) 2026 WSO2 LLC. (https://www.wso2.com).
//
// WSO2 LLC. licenses this file to you under the Apache License,
// Version 2.0 (the "License"); you may not use this file except
// in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing,
// software distributed under the License is distributed on an
// "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
// KIND, either express or implied.  See the License for the
// specific language governing permissions and limitations
// under the License.

// The text a tester types to replace a transcript part: one utterance per line,
// `Speaker: text`, optionally led by a time, `[mm:ss]` or `[hh:mm:ss]`.

import type { TestTranscriptLine } from "../types";

export const MAX_LINES = 2000;
export const MAX_SPEAKER_LENGTH = 255;
export const MAX_TEXT_LENGTH = 5000;
/** A line without a time follows the one before by its words at this pace... */
const WORDS_PER_SECOND = 2.5;
/** ...and never by less than this many seconds. */
const MIN_PACE_SECONDS = 2;

export interface TranscriptParseError {
  /** 1-based line of the text the problem is on; null when it is about the text as a whole. */
  line: number | null;
  message: string;
}

export type TranscriptParseResult =
  | { ok: true; lines: TestTranscriptLine[] }
  | { ok: false; error: TranscriptParseError };

const TIME_PREFIX = /^\[(\d+):(\d{2})(?::(\d{2}))?\]/;

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

/** The leading time in seconds and what follows it; an error message when the bracket is not a time. */
function readTime(raw: string): { seconds: number | null; rest: string } | string {
  if (!raw.startsWith("[")) return { seconds: null, rest: raw };
  const match = TIME_PREFIX.exec(raw);
  if (!match) return "the time must look like [mm:ss] or [hh:mm:ss]";
  const [, a, b, c] = match;
  const [hours, minutes, seconds] = c === undefined ? [0, Number(a), Number(b)] : [Number(a), Number(b), Number(c)];
  if (seconds > 59 || (c !== undefined && minutes > 59)) return "the time must look like [mm:ss] or [hh:mm:ss]";
  return { seconds: hours * 3600 + minutes * 60 + seconds, rest: raw.slice(match[0].length) };
}

/**
 * Turns the typed text into lines with times, or says what is wrong with the first problem.
 *
 * The speaker is everything before the first colon that is not inside the time bracket, so
 * the text may hold colons. A line without a time is paced from the one before: its words at
 * 2.5 a second, at least 2 seconds; the first such line is at 0. Times may not go backwards.
 * Blank lines are ignored.
 */
export function parseTranscriptText(input: string): TranscriptParseResult {
  const lines: TestTranscriptLine[] = [];
  let previousWords = 0;
  const fail = (line: number, message: string): TranscriptParseResult => ({
    ok: false,
    error: { line, message },
  });

  const rows = input.split(/\r\n|\r|\n/);
  for (let i = 0; i < rows.length; i++) {
    const trimmed = rows[i].trim();
    if (!trimmed) continue;
    const number = i + 1;

    if (lines.length >= MAX_LINES) return fail(number, `a transcript part can have at most ${MAX_LINES} lines`);

    const time = readTime(trimmed);
    if (typeof time === "string") return fail(number, time);
    const colon = time.rest.indexOf(":");
    if (colon < 0) return fail(number, "expected \"Speaker: text\"");
    const speaker = time.rest.slice(0, colon).trim();
    const text = time.rest.slice(colon + 1).trim();
    if (!speaker) return fail(number, "the speaker is missing before the colon");
    if (!text) return fail(number, "the text after the colon is missing");
    if (speaker.length > MAX_SPEAKER_LENGTH) {
      return fail(number, `the speaker is longer than ${MAX_SPEAKER_LENGTH} characters`);
    }
    if (text.length > MAX_TEXT_LENGTH) return fail(number, `the text is longer than ${MAX_TEXT_LENGTH} characters`);

    const previous = lines[lines.length - 1];
    let offsetSeconds: number;
    if (time.seconds !== null) {
      if (previous && time.seconds < previous.offsetSeconds) return fail(number, "the time goes back before the line above");
      offsetSeconds = time.seconds;
    } else {
      offsetSeconds = previous
        ? previous.offsetSeconds + Math.max(MIN_PACE_SECONDS, previousWords / WORDS_PER_SECOND)
        : 0;
    }
    lines.push({ speaker, text, offsetSeconds });
    previousWords = wordCount(text);
  }

  if (lines.length === 0) return { ok: false, error: { line: null, message: "add at least one line" } };
  return { ok: true, lines };
}

function clock(seconds: number): string {
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const pad = (n: number): string => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(total % 60)}` : `${pad(m)}:${pad(total % 60)}`;
}

/** "3 lines, last at 00:12, speakers: A, B" */
export function describeParsedLines(lines: readonly TestTranscriptLine[]): string {
  const speakers = [...new Set(lines.map((l) => l.speaker))];
  const last = lines[lines.length - 1];
  return `${lines.length} ${lines.length === 1 ? "line" : "lines"}, last at ${clock(last?.offsetSeconds ?? 0)}, speakers: ${speakers.join(", ")}`;
}
