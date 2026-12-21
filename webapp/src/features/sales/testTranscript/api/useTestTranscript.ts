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

// Test transcripts, from the Echo backend (ONE_WSO2_ECHO_BACKEND_URL). Where the backend does
// not have the feature on it answers 404 and the call page shows nothing of it: any failed
// read means "unavailable", and is neither retried nor reported.
//
// Keys are scoped to the signed-in subject, as the other Sales hooks are.

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAsgardeo } from "@asgardeo/react";
import { useAccessToken } from "@hooks/useAccessToken";
import { useAsgardeoSub } from "@hooks/useAsgardeoSub";
import { isEchoBackendConfigured } from "@config/apiConfig";
import type { ReplaceTestTranscriptRequest, TestTranscript } from "../types";
import { httpTestTranscriptClient, type TestTranscriptClient } from "./testTranscriptClient";

function useTestTranscriptBasis() {
  const { isSignedIn } = useAsgardeo();
  const getAccessToken = useAccessToken();
  const { state: subState } = useAsgardeoSub();
  const userSub = subState.status === "ready" ? subState.sub : undefined;
  const client: TestTranscriptClient = useMemo(() => httpTestTranscriptClient(getAccessToken), [getAccessToken]);
  const ready = isEchoBackendConfigured() && isSignedIn && Boolean(userSub);
  return { client, userSub, ready };
}

/**
 * The call's replaced transcript parts, or undefined while loading and wherever the feature is
 * unavailable (404, a network error, no Echo backend).
 */
export function useTestTranscript(meetingId: number | null) {
  const { client, userSub, ready } = useTestTranscriptBasis();
  return useQuery<TestTranscript>({
    queryKey: ["test-transcript", userSub, meetingId],
    enabled: ready && meetingId !== null,
    queryFn: () => client.get(meetingId as number),
    staleTime: 60 * 1000,
    // An answer other than 200 is the feature being off, not a blip worth asking again.
    retry: false,
  });
}

/** Replace and restore one part. Each looks at the call's test transcript again, and at what Echo derives from it. */
export function useTestTranscriptMutations(meetingId: number) {
  const { client, userSub } = useTestTranscriptBasis();
  const qc = useQueryClient();
  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["test-transcript", userSub, meetingId] }),
      qc.invalidateQueries({ queryKey: ["call-trackers", userSub] }),
      qc.invalidateQueries({ queryKey: ["meddpicc-coverage"] }),
    ]);
  };
  const replace = useMutation<void, Error, ReplaceTestTranscriptRequest>({
    mutationFn: (request) => client.replace(meetingId, request),
    onSuccess: refresh,
  });
  const restore = useMutation<void, Error, string>({
    mutationFn: (transcriptName) => client.restore(meetingId, transcriptName),
    onSuccess: refresh,
  });
  return { replace, restore };
}
