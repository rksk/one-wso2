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

import { describe, expect, it } from "vitest";
import { describeParsedLines, parseTranscriptText } from "./parseTranscriptText";

const lines = (input: string) => {
  const result = parseTranscriptText(input);
  if (!result.ok) throw new Error(`unexpected error: ${result.error.message}`);
  return result.lines;
};
const error = (input: string) => {
  const result = parseTranscriptText(input);
  if (result.ok) throw new Error("expected an error");
  return result.error;
};

describe("parseTranscriptText", () => {
  it("reads Speaker: text, and splits only at the first colon", () => {
    expect(lines("Jane Doe: We meet at 10:30: sharp")).toEqual([
      { speaker: "Jane Doe", text: "We meet at 10:30: sharp", offsetSeconds: 0 },
    ]);
  });

  it("reads [mm:ss] and [hh:mm:ss] times", () => {
    expect(lines("[01:05] A: one\n[1:02:03] B: two").map((l) => l.offsetSeconds)).toEqual([65, 3723]);
  });

  it("does not take the colons in the time bracket for the speaker's", () => {
    expect(lines("[00:12] Jane Doe: hi")[0]).toMatchObject({ speaker: "Jane Doe", text: "hi", offsetSeconds: 12 });
  });

  it("paces a line without a time from the one before: words at 2.5 a second, at least 2 seconds", () => {
    const parsed = lines("A: one two three four five six seven eight nine ten\nB: short\nC: end");
    expect(parsed.map((l) => l.offsetSeconds)).toEqual([0, 4, 6]);
  });

  it("starts from a timed line when one comes before an untimed one", () => {
    expect(lines("[00:10] A: hello there\nB: reply").map((l) => l.offsetSeconds)).toEqual([10, 12]);
  });

  it("ignores blank lines but counts them in a line number", () => {
    expect(lines("A: one\n\n   \nB: two")).toHaveLength(2);
    expect(error("A: one\n\nbroken")).toMatchObject({ line: 3 });
  });

  it("accepts a time equal to the one before", () => {
    expect(lines("[00:05] A: one\n[00:05] B: two")).toHaveLength(2);
  });

  it("refuses times that go backwards", () => {
    expect(error("[00:10] A: one\n[00:09] B: two")).toEqual({
      line: 2,
      message: "the time goes back before the line above",
    });
  });

  it("refuses a time that is not one", () => {
    expect(error("[ab] A: one").line).toBe(1);
    expect(error("[00:75] A: one").line).toBe(1);
  });

  it("refuses a line with no colon, no speaker or no text", () => {
    expect(error("no colon here").message).toMatch(/Speaker: text/);
    expect(error(": text").message).toMatch(/speaker/);
    expect(error("A:   ").message).toMatch(/text/);
  });

  it("limits the speaker to 255 characters and the text to 5000", () => {
    expect(parseTranscriptText(`${"s".repeat(255)}: ok`).ok).toBe(true);
    expect(error(`${"s".repeat(256)}: ok`).message).toMatch(/255/);
    expect(parseTranscriptText(`A: ${"t".repeat(5000)}`).ok).toBe(true);
    expect(error(`A: ${"t".repeat(5001)}`).message).toMatch(/5000/);
  });

  it("allows 2000 lines and refuses the 2001st", () => {
    const text = (n: number) => Array.from({ length: n }, () => "A: x").join("\n");
    expect(parseTranscriptText(text(2000)).ok).toBe(true);
    expect(error(text(2001))).toMatchObject({ line: 2001 });
  });

  it("refuses text with no lines in it", () => {
    expect(error(" \n ")).toEqual({ line: null, message: "add at least one line" });
  });

  it("reads Windows line endings", () => {
    expect(lines("A: one\r\nB: two")).toHaveLength(2);
  });
});

describe("describeParsedLines", () => {
  it("counts the lines, names the last time and lists each speaker once", () => {
    const parsed = lines("[00:00] A: hi\n[01:05] B: hello\n[01:09] A: bye");
    expect(describeParsedLines(parsed)).toBe("3 lines, last at 01:09, speakers: A, B");
  });
});
