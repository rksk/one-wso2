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


import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Tracker } from "../types";

const get = vi.fn();
vi.mock("@api/http", () => ({
  authedGet: (...args: unknown[]) => get(...args),
  authedPost: vi.fn(),
}));

import { httpTrackersClient, normaliseTracker } from "./trackersClient";

// An older backend sends no scanPending.
const oldTracker = {
  id: 1,
  name: "Kong",
  type: "COMPETITOR",
  active: true,
  keywords: ["Kong"],
  exclusions: [],
  scope: "SHARED",
  mine: false,
  canEdit: false,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
} as unknown as Tracker;

describe("trackers client", () => {
  beforeEach(() => get.mockReset());

  it("reads a missing scanPending as false and keeps a true one", () => {
    expect(normaliseTracker(oldTracker).scanPending).toBe(false);
    expect(normaliseTracker({ ...oldTracker, scanPending: true }).scanPending).toBe(true);
  });

  it("normalises the trackers of a call", async () => {
    const client = httpTrackersClient(async () => "token");
    get.mockResolvedValueOnce({ meetingId: 7, trackers: [{ tracker: oldTracker, count: 1, keywords: [], mentions: [] }] });
    expect((await client.callTrackers(7)).trackers[0].tracker.scanPending).toBe(false);
  });
});
