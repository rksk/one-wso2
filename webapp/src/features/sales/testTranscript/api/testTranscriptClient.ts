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

// The test-transcript routes of the Echo backend behind one interface, as the Smart Trackers
// client is: the backend over HTTP here, and a stand-in the tests can swap in.

import { authedDelete, authedGet, authedPut } from "@api/http";
import { echoServiceUrls } from "@config/apiConfig";
import { echoRead } from "../../util/salesError";
import type { ReplaceTestTranscriptRequest, TestTranscript } from "../types";

export interface TestTranscriptClient {
  get(meetingId: number): Promise<TestTranscript>;
  replace(meetingId: number, request: ReplaceTestTranscriptRequest): Promise<void>;
  restore(meetingId: number, transcriptName: string): Promise<void>;
}

export function httpTestTranscriptClient(getAccessToken: () => Promise<string>): TestTranscriptClient {
  return {
    get: async (meetingId) => {
      const body = await authedGet<Partial<TestTranscript>>(
        echoServiceUrls.testTranscript(meetingId),
        await getAccessToken(),
        undefined,
        echoRead,
      );
      return { canReplace: body.canReplace === true, parts: body.parts ?? [] };
    },
    replace: async (meetingId, request) => {
      await authedPut<unknown>(echoServiceUrls.testTranscript(meetingId), await getAccessToken(), request);
    },
    restore: async (meetingId, transcriptName) =>
      authedDelete(
        `${echoServiceUrls.testTranscript(meetingId)}?transcriptName=${encodeURIComponent(transcriptName)}`,
        await getAccessToken(),
      ),
  };
}
