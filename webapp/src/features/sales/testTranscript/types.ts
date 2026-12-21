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

/** One line of a replaced transcript part, as the Echo backend stores and returns it. */
export interface TestTranscriptLine {
  /** 1-based position in the part. Absent on lines being sent. */
  line?: number;
  speaker: string;
  text: string;
  /** Seconds from the start of the part. */
  offsetSeconds: number;
}

/** One transcript part of a call. The replaced fields are present only when `replaced` is true. */
export interface TestTranscriptPart {
  transcriptName: string;
  /** 1-based, matching the order of the call's attached transcripts on the page. */
  partNumber: number;
  replaced: boolean;
  replacedBy?: string;
  replacedAt?: string;
  lines?: TestTranscriptLine[];
}

/** GET /meetings/{id}/test-transcript. */
export interface TestTranscript {
  /** Whether the caller may replace and restore parts. */
  canReplace: boolean;
  parts: TestTranscriptPart[];
}

/** PUT body. */
export interface ReplaceTestTranscriptRequest {
  transcriptName: string;
  lines: TestTranscriptLine[];
}
