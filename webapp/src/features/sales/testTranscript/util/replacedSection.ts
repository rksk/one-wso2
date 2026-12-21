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

// Puts a replaced part's lines, which Echo keeps, where the transcript tab expects them: on
// the recording they were spoken during, like the lines of any other part.

import type { MeetingPart, TranscriptLine } from "../../api/salesTypes";
import { partsAreTimed, placeLine, type LinePlace } from "../../util/meetingParts";
import { parseUtc } from "../../util/salesTime";
import type { PlacedLine } from "../../components/TranscriptPanel";
import type { TestTranscriptPart } from "../types";

/**
 * Where a replaced line falls. Echo's lines count seconds from the start of their transcript
 * part. With that part's start known the line is placed by time, as a Meet line is; without
 * it, a call recorded in timed parts puts the line on the recording of the same position,
 * and one without timed parts on its first recording, as lines are placed before parts existed.
 */
export function placeReplacedLine(
  offsetSeconds: number,
  transcript: MeetingPart,
  index: number,
  recordings: readonly MeetingPart[],
  defaultRecordingId: number,
): LinePlace | null {
  const start = parseUtc(transcript.startTime);
  if (partsAreTimed(recordings) && !start) {
    const recording = recordings[Math.min(index, recordings.length - 1)];
    return { recordingId: recording.id, offsetSeconds };
  }
  const spoken = start ? new Date(start.getTime() + offsetSeconds * 1000).toISOString() : "";
  const line: TranscriptLine = { speaker: "", text: "", offsetSeconds, startTime: spoken, endTime: spoken };
  return placeLine(line, recordings, defaultRecordingId);
}

/** The lines of a replaced part, placed on the call's recordings. */
export function replacedLines(
  part: TestTranscriptPart,
  transcript: MeetingPart,
  index: number,
  recordings: readonly MeetingPart[],
  defaultRecordingId: number,
): PlacedLine[] {
  return (part.lines ?? []).map((l) => {
    const place = placeReplacedLine(l.offsetSeconds, transcript, index, recordings, defaultRecordingId);
    const spoken = parseUtc(transcript.startTime);
    const startTime = spoken ? new Date(spoken.getTime() + l.offsetSeconds * 1000).toISOString() : "";
    return {
      line: { speaker: l.speaker, text: l.text, offsetSeconds: l.offsetSeconds, startTime, endTime: startTime },
      place,
    };
  });
}
