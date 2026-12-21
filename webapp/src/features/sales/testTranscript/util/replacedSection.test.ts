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
import type { MeetingPart } from "../../api/salesTypes";
import { placeReplacedLine } from "./replacedSection";

const part = (id: number, startTime: string | null, endTime: string | null = null): MeetingPart => ({
  id,
  startTime,
  endTime,
  state: "ATTACHED",
});

describe("placeReplacedLine", () => {
  it("places a line by time on the recording it falls in", () => {
    const recordings = [
      part(1, "2026-09-24T07:30:00Z", "2026-09-24T07:40:00Z"),
      part(2, "2026-09-24T07:45:00Z", "2026-09-24T08:30:00Z"),
    ];
    const transcript = part(9, "2026-09-24T07:46:00Z");
    expect(placeReplacedLine(30, transcript, 1, recordings, -1)).toEqual({ recordingId: 2, offsetSeconds: 90 });
  });

  it("uses the offset on the first recording when the parts are not timed", () => {
    expect(placeReplacedLine(42, part(9, null), 0, [part(1, null)], -1)).toEqual({ recordingId: 1, offsetSeconds: 42 });
  });

  it("uses the default recording when there are none", () => {
    expect(placeReplacedLine(5, part(9, null), 0, [], -1)).toEqual({ recordingId: -1, offsetSeconds: 5 });
  });

  it("puts a line on the recording of the same position when only the recordings are timed", () => {
    const recordings = [part(1, "2026-09-24T07:30:00Z"), part(2, "2026-09-24T07:45:00Z")];
    expect(placeReplacedLine(8, part(9, null), 1, recordings, -1)).toEqual({ recordingId: 2, offsetSeconds: 8 });
  });
});
