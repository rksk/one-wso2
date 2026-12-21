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

import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { TestTranscript } from "../types";
import { useTestTranscript, useTestTranscriptMutations } from "./useTestTranscript";

const client = vi.hoisted(() => ({ get: vi.fn(), replace: vi.fn(), restore: vi.fn() }));

vi.mock("@asgardeo/react", () => ({ useAsgardeo: () => ({ isSignedIn: true }) }));
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "token" }));
vi.mock("@hooks/useAsgardeoSub", () => ({
  useAsgardeoSub: () => ({ state: { status: "ready", sub: "user-1" }, retry: () => {} }),
}));
vi.mock("@config/apiConfig", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@config/apiConfig")>()),
  isEchoBackendConfigured: () => true,
}));
vi.mock("./testTranscriptClient", () => ({ httpTestTranscriptClient: () => client }));

const answer = (name: string): TestTranscript => ({
  canReplace: true,
  parts: [{ transcriptName: name, partNumber: 1, replaced: false }],
});

// The app's own defaults, which do not look again when a page opens.
const newClient = () =>
  new QueryClient({ defaultOptions: { queries: { refetchOnMount: false, refetchOnWindowFocus: false } } });
const wrapperFor = (qc: QueryClient) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
  };

beforeEach(() => {
  client.get.mockReset();
  client.replace.mockReset().mockResolvedValue(undefined);
  client.restore.mockReset().mockResolvedValue(undefined);
});

describe("useTestTranscript", () => {
  it("reads the call's answer", async () => {
    client.get.mockResolvedValue(answer("a"));
    const { result } = renderHook(() => useTestTranscript(7), { wrapper: wrapperFor(newClient()) });
    await waitFor(() => expect(result.current.data).toEqual(answer("a")));
    expect(client.get).toHaveBeenCalledWith(7);
  });

  it("hides what an earlier read returned when a later read fails", async () => {
    client.get.mockResolvedValueOnce(answer("a")).mockRejectedValueOnce(new Error("404"));
    const qc = newClient();
    const { result } = renderHook(() => useTestTranscript(7), { wrapper: wrapperFor(qc) });
    await waitFor(() => expect(result.current.data).toEqual(answer("a")));
    await qc.invalidateQueries({ queryKey: ["test-transcript", "user-1", 7] });
    await waitFor(() => expect(result.current.data).toBeUndefined());
  });

  it("reads again when a page opens on an answer gone stale, despite the app default", async () => {
    client.get.mockResolvedValue(answer("b"));
    const qc = newClient();
    qc.setQueryData(["test-transcript", "user-1", 7], answer("a"), { updatedAt: Date.now() - 10 * 60 * 1000 });
    const { result } = renderHook(() => useTestTranscript(7), { wrapper: wrapperFor(qc) });
    await waitFor(() => expect(result.current.data).toEqual(answer("b")));
    expect(client.get).toHaveBeenCalledTimes(1);
  });
});

describe("useTestTranscriptMutations", () => {
  it("writes to the call it was asked about and refreshes that call, whatever the page shows by then", async () => {
    const qc = newClient();
    const invalidate = vi.spyOn(qc, "invalidateQueries");
    const { result } = renderHook(() => useTestTranscriptMutations(), { wrapper: wrapperFor(qc) });
    const request = { transcriptName: "a", lines: [{ speaker: "A", text: "hi", offsetSeconds: 0 }] };

    await result.current.replace.mutateAsync({ meetingId: 7, request });
    await result.current.restore.mutateAsync({ meetingId: 8, transcriptName: "b" });

    expect(client.replace).toHaveBeenCalledWith(7, request);
    expect(client.restore).toHaveBeenCalledWith(8, "b");
    const keys = invalidate.mock.calls.map(([filter]) => filter?.queryKey);
    expect(keys).toContainEqual(["test-transcript", "user-1", 7]);
    expect(keys).toContainEqual(["test-transcript", "user-1", 8]);
  });
});
