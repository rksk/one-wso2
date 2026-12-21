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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

// Everything around the tabs is stubbed: these tests are about which pane opens, and
// what the URL says about it.
type Part = { id: number; startTime: string | null; endTime: string | null; state: "ATTACHED" };
const state: {
  echoConfigured: boolean;
  trackersOn: boolean;
  trackersStale: boolean;
  recordings: Part[];
  smartNotes: Part[];
  transcripts: Part[];
  testTranscript: unknown;
  links: Record<string, string | null>;
  callContext: unknown;
} = {
  echoConfigured: true,
  trackersOn: false,
  trackersStale: false,
  recordings: [],
  smartNotes: [],
  transcripts: [],
  testTranscript: undefined,
  links: {},
  callContext: null,
};
// The call's live opportunity and account, as the Echo backend answers them.
const NO_LINKS = {
  opportunity: { id: null, status: "unavailable", live: null },
  account: { id: null, status: "unavailable", live: null },
};
vi.mock("../callContext/api/useCallContext", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../callContext/api/useCallContext")>()),
  useMeetingCallContext: () => state.callContext,
}));
vi.mock("../components/SalesShell", () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("../api/useSalesData", () => ({
  isSalesBackendConfigured: () => true,
  useMeeting: () => ({
    data: {
      meetingId: 7, title: "Budget sign-off", googleEventId: "e", host: "ravi@wso2.com",
      startTime: "2026-09-24 07:30:00", endTime: "2026-09-24 08:30:00",
      internalParticipants: "ravi@wso2.com", externalParticipants: null,
      meetingStatus: "ACTIVE", isRecurring: false,
      recordings: state.recordings, transcripts: state.transcripts, smartNotes: state.smartNotes,
      ...state.links,
    },
    isLoading: false,
    error: null,
  }),
  useTranscripts: (_id: number | null, ids: number[]) =>
    ids.map(() => ({ data: { lines: [] }, isLoading: false, error: null })),
}));
vi.mock("../meddpicc/api/useCallMeddpicc", () => ({
  useCallMeddpicc: () => ({ configured: state.echoConfigured, opportunityId: "006X", insight: { markers: [] } }),
}));
// Smart Trackers: on or off as a test says, and what the tab is handed.
const refetchTrackers = vi.hoisted(() => vi.fn());
vi.mock("../trackers/api/useTrackers", () => ({
  useTrackersOn: () => state.trackersOn,
  useCallTrackers: () => ({
    data: { meetingId: 7, trackers: [] },
    isLoading: false,
    isFetching: false,
    isStale: state.trackersStale,
    error: null,
    refetch: refetchTrackers,
  }),
}));
// The pane offers one mention to play, at the second a test sets.
const mention = { offsetSeconds: 0 };
vi.mock("../trackers/components/CallTrackersTab", () => ({
  default: ({ onSeek }: { onSeek: (m: { offsetSeconds: number }) => void }) => (
    <div>
      trackers pane
      <button type="button" onClick={() => onSeek(mention)}>
        play mention
      </button>
    </div>
  ),
}));
// Who the caller is to the sales backend, and the re-analysis request, as the page wires them.
const caller = { isAdmin: false, workEmail: null as string | null, isPending: false };
const mutateAsync = vi.fn(async () => ({}));
const showSuccess = vi.fn();
const showError = vi.fn();
vi.mock("../meddpicc/api/useMeddpiccMutations", () => ({
  useReanalyseMeeting: () => ({ mutateAsync, isPending: caller.isPending }),
}));
vi.mock("../api/useSalesGate", () => ({
  useSalesGate: () => ({ isResolved: true, isAdmin: caller.isAdmin, workEmail: caller.workEmail }),
}));
vi.mock("@context/notifications/NotificationsContext", () => ({
  useNotifications: () => ({ showSuccess, showError }),
}));
// The player's handle is what a seek goes through: the spy records the second asked for.
const seekTo = vi.hoisted(() => vi.fn());
vi.mock("../components/RecordingPlayer", async () => {
  const { forwardRef, useImperativeHandle } = await import("react");
  const Player = forwardRef<
    { seekTo: (seconds: number) => void },
    { recordingId?: number; startAt?: number; playOnStart?: boolean }
  >(function Player({ recordingId, startAt, playOnStart }, ref) {
    useImperativeHandle(ref, () => ({ seekTo }), []);
    return (
      <div>player {recordingId ?? "default"}{startAt ? ` at ${startAt}` : ""}{playOnStart ? " playing" : ""}</div>
    );
  });
  return { default: Player };
});
// Says whether the page gave it lines to draw, and how many, or left it to read the transcript.
vi.mock("../components/SpeakerTimeline", () => ({
  default: ({ lines }: { lines?: unknown[] }) => <div>{lines ? `timeline of ${lines.length} lines` : "timeline"}</div>,
}));
vi.mock("../components/SmartNotesPanel", () => ({
  default: ({ smartNoteId }: { smartNoteId?: number }) => <div>smart notes {smartNoteId ?? "default"}</div>,
}));
// The transcript tab shows each section's notice and lines, as the real panel does.
vi.mock("../components/TranscriptPanel", () => ({
  default: ({ sections }: { sections: { notice?: ReactNode; lines: { line: { speaker: string; text: string } }[] }[] }) => (
    <div>
      transcript pane
      {sections.map((section, i) => (
        <div key={i}>
          {section.notice}
          {section.lines.map(({ line }, j) => (
            <p key={j}>{`${line.speaker}: ${line.text}`}</p>
          ))}
        </div>
      ))}
    </div>
  ),
}));
// Test transcripts: what the Echo backend answered (undefined where the feature is off), and the
// writes the page asks for.
const replaceMutate = vi.hoisted(() => vi.fn(async () => undefined));
const restoreMutate = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("../testTranscript/api/useTestTranscript", () => ({
  useTestTranscript: () => ({ data: state.testTranscript }),
  useTestTranscriptMutations: () => ({
    replace: { mutateAsync: replaceMutate },
    restore: { mutateAsync: restoreMutate },
  }),
}));
vi.mock("../meddpicc/components/CallMeddpiccStrip", () => ({ default: () => <div>strip</div> }));
vi.mock("../meddpicc/components/CallMeddpiccTab", () => ({
  default: ({
    focusLetter,
    reanalysis,
  }: {
    focusLetter: string | null;
    reanalysis?: { allowed: boolean; inFlight: boolean; request: () => void };
  }) => (
    <div>
      meddpicc pane, letter {focusLetter ?? "none"}
      {reanalysis?.allowed && (
        <button type="button" onClick={reanalysis.request}>
          {reanalysis.inFlight ? "analysing" : "analyse again"}
        </button>
      )}
    </div>
  ),
}));

// The rail badges read the active perspective and which rail rows the person may see.
vi.mock("@components/side-rail/usePerspectiveVisibility", () => ({
  usePerspectiveVisibility: () => ({
    resolveVisible: () => true,
    isResolving: false,
    visibleLeaves: [],
    isError: false,
    retry: () => {},
  }),
}));
vi.mock("@context/perspective/PerspectiveContext", () => ({
  useActivePerspective: () => ({ key: "sales", label: "Sales", icon: () => null, access: true, path: "/sales" }),
}));

import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router";
import { RailBadgeProvider } from "@components/side-rail/RailBadgeProvider";
import { setSalesPreviewMembership } from "@config/salesPreview";
import MeetingDetailPage from "./MeetingDetailPage";

function Where() {
  const { pathname, search } = useLocation();
  return <div data-testid="where">{pathname + search}</div>;
}

const renderAt = (path: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <RailBadgeProvider>
          <Where />
          <Link to="/sales/meetings/8?tab=transcript">Next call</Link>
          <Routes>
            <Route path="/sales/meetings/:meetingId" element={<MeetingDetailPage />} />
          </Routes>
        </RailBadgeProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  state.echoConfigured = true;
  state.trackersOn = false;
  state.trackersStale = false;
  refetchTrackers.mockClear();
  seekTo.mockClear();
  mention.offsetSeconds = 0;
  state.recordings = [];
  state.smartNotes = [];
  state.transcripts = [];
  state.testTranscript = undefined;
  replaceMutate.mockClear();
  restoreMutate.mockClear();
  state.links = {};
  state.callContext = NO_LINKS;
  caller.isAdmin = false;
  caller.workEmail = null;
  caller.isPending = false;
  mutateAsync.mockClear();
  showSuccess.mockClear();
  showError.mockClear();
});

const part = (id: number): Part => ({ id, startTime: null, endTime: null, state: "ATTACHED" });

describe("MeetingDetailPage tabs", () => {
  it("opens on Summary by default", () => {
    renderAt("/sales/meetings/7");
    expect(screen.getByRole("tab", { name: "Summary" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("smart notes default")).toBeInTheDocument();
  });

  // The meetings table sends a row here: the call's analysis, at a Letter from a circle.
  it("opens on the MEDDPICC analysis at the Letter the URL names", () => {
    renderAt("/sales/meetings/7?tab=meddpicc&letter=E");
    expect(screen.getByRole("tab", { name: "MEDDPICC" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("meddpicc pane, letter E")).toBeInTheDocument();
  });

  // A quote on a deal links here: the transcript, with the recording at the second it was said.
  it("opens the recording at the second the URL names", () => {
    renderAt("/sales/meetings/7?tab=transcript&t=760");
    expect(screen.getByRole("tab", { name: "Transcript" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("player default at 760")).toBeInTheDocument();
  });

  // Recorded in two parts: the second it names falls in the second part, timed from that part's start.
  it("opens the part the second falls in, for a call recorded in parts", () => {
    state.recordings = [
      { id: 11, startTime: "2026-09-24 07:30:00", endTime: "2026-09-24 07:40:00", state: "ATTACHED" },
      { id: 12, startTime: "2026-09-24 07:45:00", endTime: "2026-09-24 08:30:00", state: "ATTACHED" },
    ];
    renderAt("/sales/meetings/7?tab=transcript&t=1200");
    expect(screen.getByRole("tab", { name: /^Part 2/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("player 12 at 300")).toBeInTheDocument();
  });

  it("ignores a second it cannot read", () => {
    renderAt("/sales/meetings/7?t=12:40");
    expect(screen.getByText("player default")).toBeInTheDocument();
  });

  it("writes a tab chosen from the bar back to the URL, without the Letter", async () => {
    renderAt("/sales/meetings/7?tab=meddpicc&letter=E");
    await userEvent.click(screen.getByRole("tab", { name: "Transcript" }));
    expect(screen.getByText("transcript pane")).toBeInTheDocument();
    expect(screen.getByTestId("where")).toHaveTextContent(/^\/sales\/meetings\/7\?tab=transcript$/);
  });

  it("falls back to Summary when MEDDPICC isn't configured, or the tab is unknown", () => {
    state.echoConfigured = false;
    const { unmount } = renderAt("/sales/meetings/7?tab=meddpicc");
    expect(screen.queryByRole("tab", { name: "MEDDPICC" })).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Summary" })).toHaveAttribute("aria-selected", "true");
    unmount();

    state.echoConfigured = true;
    renderAt("/sales/meetings/7?tab=nonsense");
    expect(screen.getByRole("tab", { name: "Summary" })).toHaveAttribute("aria-selected", "true");
  });
});

// A call stopped and started again has a recording and notes for each part.
describe("MeetingDetailPage's Trackers tab", () => {
  it("is left out while Smart Trackers is off, and its address opens Summary", () => {
    renderAt("/sales/meetings/7?tab=trackers");
    expect(screen.queryByRole("tab", { name: "Trackers" })).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Summary" })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByText("trackers pane")).not.toBeInTheDocument();
  });

  it("sits between MEDDPICC and Transcript when it is on, and opens from the URL", () => {
    state.trackersOn = true;
    renderAt("/sales/meetings/7?tab=trackers");
    const tabs = screen.getAllByRole("tab").map((t) => t.textContent);
    expect(tabs.slice(0, 4)).toEqual(["Summary", "MEDDPICC", "Trackers", "Transcript"]);
    expect(screen.getByRole("tab", { name: "Trackers" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("trackers pane")).toBeInTheDocument();
  });

  it("looks again when Trackers is opened with answers gone stale, and not when they are fresh", async () => {
    state.trackersOn = true;
    state.trackersStale = true;
    renderAt("/sales/meetings/7");
    expect(refetchTrackers).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("tab", { name: "Trackers" }));
    expect(refetchTrackers).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("tab", { name: "Summary" }));
    state.trackersStale = false;
    await userEvent.click(screen.getByRole("tab", { name: "Trackers" }));
    expect(refetchTrackers).toHaveBeenCalledTimes(1);
  });

  it("writes the tab chosen from the bar back to the URL", async () => {
    state.trackersOn = true;
    renderAt("/sales/meetings/7");
    await userEvent.click(screen.getByRole("tab", { name: "Trackers" }));
    expect(screen.getByTestId("where")).toHaveTextContent("/sales/meetings/7?tab=trackers");
  });
});

describe("MeetingDetailPage's Trackers tab Preview badge", () => {
  const saved = window.config;
  afterEach(() => {
    window.config = saved;
    setSalesPreviewMembership(null);
  });
  const open = (flag: true | "preview", member: boolean) => {
    window.config = { ...(saved ?? {}), ONE_WSO2_PREVIEW_FEATURES: { smartTrackers: flag } } as Window["config"];
    setSalesPreviewMembership({ sub: "user-under-test", member });
    state.trackersOn = true;
    renderAt("/sales/meetings/7?tab=trackers");
    return screen.getByRole("tab", { name: /^Trackers/ });
  };

  it("marks the tab for a member of the preview group, and names it in the tab's label", () => {
    const tab = open("preview", true);
    expect(tab).toHaveAttribute("aria-label", "Trackers, preview");
    expect(within(tab).getByText("Preview")).toBeInTheDocument();
  });

  it("shows no badge when the feature is released to everyone with true", () => {
    const tab = open(true, true);
    expect(tab).toHaveAttribute("aria-label", "Trackers");
    expect(within(tab).queryByText("Preview")).not.toBeInTheDocument();
  });
});

describe("MeetingDetailPage's playing a tracker mention", () => {
  // Two recordings with nothing recorded between them: 0-600 s and 900-3600 s of the call.
  const inParts = () => {
    state.trackersOn = true;
    state.recordings = [
      { id: 11, startTime: "2026-09-24 07:30:00", endTime: "2026-09-24 07:40:00", state: "ATTACHED" },
      { id: 12, startTime: "2026-09-24 07:45:00", endTime: "2026-09-24 08:30:00", state: "ATTACHED" },
    ];
  };

  it("plays the part the moment falls in from its start, even when that is the very start", async () => {
    inParts();
    mention.offsetSeconds = 900;
    renderAt("/sales/meetings/7?tab=trackers");
    expect(screen.getByText("player 11")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "play mention" }));
    expect(screen.getByText("player 12 playing")).toBeInTheDocument();
  });

  it("seeks within the part already showing, by the second counted from that part's start", async () => {
    inParts();
    mention.offsetSeconds = 120;
    renderAt("/sales/meetings/7?tab=trackers");
    await userEvent.click(screen.getByRole("button", { name: "play mention" }));
    // Part 1 starts the call, so its second is the call's second, and the part is not switched.
    expect(seekTo).toHaveBeenCalledExactlyOnceWith(120);
    expect(screen.getByText("player 11")).toBeInTheDocument();
  });

  it("converts a second in the part showing into its own, when that part began later in the call", async () => {
    inParts();
    mention.offsetSeconds = 1000;
    renderAt("/sales/meetings/7?tab=trackers");
    await userEvent.click(screen.getByRole("tab", { name: /^Part 2/ }));
    await userEvent.click(screen.getByRole("button", { name: "play mention" }));
    // Part 2 starts 15 minutes (900 s) into the call: 1000 s is 100 s into it.
    expect(seekTo).toHaveBeenCalledExactlyOnceWith(100);
  });

  it("seeks the one default recording of a call that lists none, at the call's second", async () => {
    state.trackersOn = true;
    mention.offsetSeconds = 300;
    renderAt("/sales/meetings/7?tab=trackers");
    expect(screen.getByText("player default")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "play mention" }));
    expect(seekTo).toHaveBeenCalledExactlyOnceWith(300);
  });

  it("does not seek for a moment between recordings", async () => {
    inParts();
    mention.offsetSeconds = 750;
    renderAt("/sales/meetings/7?tab=trackers");
    await userEvent.click(screen.getByRole("button", { name: "play mention" }));
    expect(seekTo).not.toHaveBeenCalled();
  });

  it("does not start a part that was only picked", async () => {
    inParts();
    renderAt("/sales/meetings/7?tab=trackers");
    await userEvent.click(screen.getByRole("tab", { name: /^Part 2/ }));
    expect(screen.getByText("player 12")).toBeInTheDocument();
  });

  it("says so, and leaves playback alone, for a moment between two recordings", async () => {
    inParts();
    mention.offsetSeconds = 750;
    renderAt("/sales/meetings/7?tab=trackers");
    await userEvent.click(screen.getByRole("tab", { name: /^Part 2/ }));
    await userEvent.click(screen.getByRole("button", { name: "play mention" }));
    expect(showError).toHaveBeenCalledWith("That moment is not in any recording of this call.");
    expect(screen.getByText("player 12")).toBeInTheDocument();
  });
});

describe("MeetingDetailPage parts", () => {
  it("shows no part choice for a call recorded in one go", () => {
    state.recordings = [part(11)];
    renderAt("/sales/meetings/7");
    expect(screen.queryByRole("tab", { name: /^Part / })).not.toBeInTheDocument();
    expect(screen.getByText("player 11")).toBeInTheDocument();
  });

  it("offers every recording and plays the one picked", async () => {
    state.recordings = [part(11), part(12)];
    renderAt("/sales/meetings/7");
    expect(screen.getByRole("tab", { name: "Part 1" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("player 11")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: "Part 2" }));
    expect(screen.getByText("player 12")).toBeInTheDocument();
  });

  it("shows every smart notes of the call", () => {
    state.smartNotes = [part(21), part(22)];
    renderAt("/sales/meetings/7");
    expect(screen.getByText("Notes 1")).toBeInTheDocument();
    expect(screen.getByText("smart notes 21")).toBeInTheDocument();
    expect(screen.getByText("smart notes 22")).toBeInTheDocument();
  });
});

// The MEDDPICC tab's Analyse again is the page's to wire: who may ask, which meeting, and
// what is said when the request is taken or refused.
describe("MeetingDetailPage's Analyse again", () => {
  const at = () => renderAt("/sales/meetings/7?tab=meddpicc");

  it("is offered to the call's host and to an admin, not to anyone else", () => {
    let view = at();
    expect(screen.queryByRole("button", { name: "analyse again" })).not.toBeInTheDocument();
    view.unmount();

    caller.workEmail = "ravi@wso2.com"; // the host
    view = at();
    expect(screen.getByRole("button", { name: "analyse again" })).toBeInTheDocument();
    view.unmount();

    caller.workEmail = "someone@wso2.com";
    caller.isAdmin = true;
    at();
    expect(screen.getByRole("button", { name: "analyse again" })).toBeInTheDocument();
  });

  it("asks for this meeting and says it will be analysed again, or says what went wrong", async () => {
    caller.workEmail = "ravi@wso2.com";
    const view = at();
    await userEvent.click(screen.getByRole("button", { name: "analyse again" }));
    expect(mutateAsync).toHaveBeenCalledWith(7);
    await waitFor(() => expect(showSuccess).toHaveBeenCalledWith('"Budget sign-off" will be analysed again.'));
    expect(showError).not.toHaveBeenCalled();
    view.unmount();

    mutateAsync.mockRejectedValueOnce(new Error("refused"));
    at();
    await userEvent.click(screen.getByRole("button", { name: "analyse again" }));
    await waitFor(() => expect(showError).toHaveBeenCalledTimes(1));
    expect(showSuccess).toHaveBeenCalledTimes(1);
  });

  it("shows the request in flight", () => {
    caller.workEmail = "ravi@wso2.com";
    caller.isPending = true;
    at();
    expect(screen.getByRole("button", { name: "analysing" })).toBeInTheDocument();
  });
});

// The call's opportunity and account: live from Salesforce, else the snapshot taken when it was linked.
describe("MeetingDetailPage's opportunity and account", () => {
  const OPP = "006AA000001aBcDEF1";
  const ACC = "001AA000001aBcDEF1";
  const liveOpportunity = {
    id: OPP, name: "Harbourline – API platform", ownerName: "Nadia Perera", ownerEmail: "nadia@wso2.com",
    salesRegion: "APAC", stage: "Qualify", recordType: "First Sale", amount: 120000, currency: "USD",
    closeDate: "2026-12-15", isClosed: false, accountId: ACC, accountName: "Harbourline",
  };
  const liveAccount = {
    id: ACC, name: "Harbourline", region: "Asia Pacific", salesRegion: "APAC",
    ownerName: "Ola Berg", ownerEmail: "ola@wso2.com",
    technicalOwnerName: "Tharindu Silva", technicalOwnerEmail: "tharindu@wso2.com",
  };
  const linkedToTheDeal = () => {
    state.links = {
      opportunityId: OPP,
      opportunityDetails: JSON.stringify({
        customerId: ACC, customerName: "Harbourline", stage: "Discovery", amount: 90000, currency: "USD",
        closeDate: "2026-10-01",
      }),
    };
  };
  const card = (name: string) => screen.getByRole("region", { name });

  it("shows the live opportunity and account", () => {
    linkedToTheDeal();
    state.callContext = {
      opportunity: { id: OPP, status: "ready", live: liveOpportunity },
      account: { id: ACC, status: "ready", live: liveAccount },
    };
    renderAt("/sales/meetings/7");

    const opportunity = card("Opportunity");
    expect(within(opportunity).getByRole("link", { name: "Harbourline – API platform" })).toHaveAttribute(
      "href",
      `/sales/deals/${OPP}`,
    );
    expect(opportunity).toHaveTextContent("Nadia Perera");
    expect(opportunity).toHaveTextContent("nadia@wso2.com");
    expect(opportunity).toHaveTextContent("APAC");
    expect(opportunity).toHaveTextContent("Qualify");
    expect(opportunity).toHaveTextContent("120,000 USD");
    expect(opportunity).toHaveTextContent("15/12/2026");
    expect(within(opportunity).queryByText("as linked")).not.toBeInTheDocument();

    const account = card("Account");
    expect(account).toHaveTextContent("Harbourline");
    // The Sales Region, as the list shows it, not the broader Region.
    expect(within(account).getByText("APAC")).toBeInTheDocument();
    expect(account).not.toHaveTextContent("Asia Pacific");
    expect(account).toHaveTextContent("Ola Berg");
    expect(account).toHaveTextContent("Tharindu Silva");
    expect(within(account).queryByText("as linked")).not.toBeInTheDocument();

    // The host is labelled as the host now: the owner is the opportunity's.
    expect(screen.getByText("Host")).toBeInTheDocument();
    expect(within(account).getByText("Account owner")).toBeInTheDocument();
  });

  it("falls back to the snapshot taken when the call was linked, labelled as such", () => {
    linkedToTheDeal();
    state.callContext = {
      opportunity: { id: OPP, status: "unavailable", live: null },
      account: { id: ACC, status: "unavailable", live: null },
    };
    renderAt("/sales/meetings/7");

    const opportunity = card("Opportunity");
    expect(within(opportunity).getByText("as linked")).toBeInTheDocument();
    expect(opportunity).toHaveTextContent("Discovery");
    expect(opportunity).toHaveTextContent("90,000 USD");
    expect(opportunity).toHaveTextContent("01/10/2026");
    expect(within(opportunity).getByRole("link", { name: "Open deal" })).toHaveAttribute(
      "href",
      `/sales/deals/${OPP}`,
    );

    const account = card("Account");
    expect(within(account).getByText("as linked")).toBeInTheDocument();
    expect(account).toHaveTextContent("Harbourline");
  });

  it("shows skeletons, not the snapshot, while the live details load", () => {
    linkedToTheDeal();
    state.callContext = {
      opportunity: { id: OPP, status: "loading", live: null },
      account: { id: ACC, status: "loading", live: null },
    };
    renderAt("/sales/meetings/7");
    expect(within(card("Opportunity")).queryByText("as linked")).not.toBeInTheDocument();
    expect(card("Opportunity")).not.toHaveTextContent("Discovery");
  });

  it("names a lead's company, with no cards, for a call linked to a lead only", () => {
    state.links = { leadId: "00QAA000001aBcDEF1", leadCompany: "Kestrel Labs" };
    renderAt("/sales/meetings/7");
    expect(screen.queryByRole("region", { name: "Opportunity" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Account" })).not.toBeInTheDocument();
    expect(screen.getByText("Lead")).toBeInTheDocument();
    expect(screen.getByText("Kestrel Labs")).toBeInTheDocument();
  });
});

describe("MeetingDetailPage test transcripts", () => {
  const NAME = "conferenceRecords/abc/transcripts/def";
  const replacedPart = {
    transcriptName: NAME,
    partNumber: 1,
    replaced: true,
    replacedBy: "tester@example.com",
    replacedAt: "2026-12-22T10:15:00Z",
    lines: [{ line: 1, speaker: "Jane Doe", text: "We use Kong today.", offsetSeconds: 12 }],
  };
  beforeEach(() => {
    state.transcripts = [part(21)];
  });

  it("shows nothing extra where the feature is unavailable", () => {
    renderAt("/sales/meetings/7?tab=transcript");
    expect(screen.queryByRole("button", { name: /Replace transcript/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Test transcript:/)).not.toBeInTheDocument();
  });

  it("shows Echo's lines and the notice for a replaced part", () => {
    state.testTranscript = { canReplace: false, parts: [replacedPart] };
    renderAt("/sales/meetings/7?tab=transcript");
    expect(screen.getByText("Jane Doe: We use Kong today.")).toBeInTheDocument();
    expect(screen.getByText(/Test transcript: replaced by tester@example.com on /)).toHaveTextContent(
      /Echo analyses this text\. The recording is unchanged\./,
    );
  });

  it("leaves a part that is not replaced as it is", () => {
    state.testTranscript = { canReplace: true, parts: [{ transcriptName: NAME, partNumber: 1, replaced: false }] };
    renderAt("/sales/meetings/7?tab=transcript");
    expect(screen.queryByText(/Test transcript:/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Replace transcript (test)" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Restore original" })).not.toBeInTheDocument();
  });

  it("hides both actions when the caller cannot replace", () => {
    state.testTranscript = { canReplace: false, parts: [replacedPart] };
    renderAt("/sales/meetings/7?tab=transcript");
    expect(screen.queryByRole("button", { name: /Replace transcript/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Restore original" })).not.toBeInTheDocument();
  });

  it("says what is wrong with the text, and sends the parsed lines to the backend when it is right", async () => {
    state.testTranscript = { canReplace: true, parts: [{ transcriptName: NAME, partNumber: 1, replaced: false }] };
    renderAt("/sales/meetings/7?tab=transcript");
    await userEvent.click(screen.getByRole("button", { name: "Replace transcript (test)" }));
    const dialog = await screen.findByRole("dialog");
    const field = within(dialog).getByRole("textbox", { name: "Transcript text" });

    await userEvent.type(field, "no colon here");
    expect(within(dialog).getByText(/Line 1: expected "Speaker: text"/)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Save" })).toBeDisabled();

    await userEvent.clear(field);
    await userEvent.type(field, "[[00:12] Jane Doe: We use Kong today.");
    expect(within(dialog).getByText("1 line, last at 00:12, speakers: Jane Doe")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(replaceMutate).toHaveBeenCalledWith({
      meetingId: 7,
      request: {
        transcriptName: NAME,
        lines: [{ speaker: "Jane Doe", text: "We use Kong today.", offsetSeconds: 12 }],
      },
    });
    await waitFor(() => expect(showSuccess).toHaveBeenCalledWith(expect.stringContaining("analysing")));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("shows the backend's refusal in the dialog and keeps the text", async () => {
    replaceMutate.mockRejectedValueOnce(new Error("Not allowed"));
    state.testTranscript = { canReplace: true, parts: [{ transcriptName: NAME, partNumber: 1, replaced: false }] };
    renderAt("/sales/meetings/7?tab=transcript");
    await userEvent.click(screen.getByRole("button", { name: "Replace transcript (test)" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByRole("textbox", { name: "Transcript text" }), "A: hi");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await within(dialog).findByText("Not allowed")).toBeInTheDocument();
    expect(within(dialog).getByRole("textbox", { name: "Transcript text" })).toHaveValue("A: hi");
  });

  it("asks before restoring, then restores the part", async () => {
    state.testTranscript = { canReplace: true, parts: [replacedPart] };
    renderAt("/sales/meetings/7?tab=transcript");
    await userEvent.click(screen.getByRole("button", { name: "Restore original" }));
    const dialog = await screen.findByRole("dialog");
    expect(restoreMutate).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole("button", { name: "Restore original" }));
    expect(restoreMutate).toHaveBeenCalledWith({ meetingId: 7, transcriptName: NAME });
    await waitFor(() => expect(showSuccess).toHaveBeenCalled());
  });
  it("keeps the fields as they were sent while the text is being saved", async () => {
    let finish: () => void = () => {};
    replaceMutate.mockImplementationOnce(
      () => new Promise<undefined>((resolve) => (finish = () => resolve(undefined))),
    );
    state.testTranscript = { canReplace: true, parts: [{ transcriptName: NAME, partNumber: 1, replaced: false }] };
    renderAt("/sales/meetings/7?tab=transcript");
    await userEvent.click(screen.getByRole("button", { name: "Replace transcript (test)" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByRole("textbox", { name: "Transcript text" }), "A: hi");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(within(dialog).getByRole("textbox", { name: "Transcript text" })).toBeDisabled();
    finish();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("does not carry a typed replacement over to the next call", async () => {
    state.testTranscript = { canReplace: true, parts: [{ transcriptName: NAME, partNumber: 1, replaced: false }] };
    renderAt("/sales/meetings/7?tab=transcript");
    await userEvent.click(screen.getByRole("button", { name: "Replace transcript (test)" }));
    const field = within(await screen.findByRole("dialog")).getByRole("textbox", { name: "Transcript text" });
    await userEvent.type(field, "A: hi");

    await userEvent.click(screen.getByRole("link", { name: "Next call", hidden: true }));
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("/sales/meetings/8"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await userEvent.click(screen.getByRole("button", { name: "Replace transcript (test)" }));
    expect(within(await screen.findByRole("dialog")).getByRole("textbox", { name: "Transcript text" })).toHaveValue("");
  });

  it("does not carry a restore confirmation over to the next call", async () => {
    state.testTranscript = { canReplace: true, parts: [replacedPart] };
    renderAt("/sales/meetings/7?tab=transcript");
    await userEvent.click(screen.getByRole("button", { name: "Restore original" }));
    await screen.findByRole("dialog");

    await userEvent.click(screen.getByRole("link", { name: "Next call", hidden: true }));
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("/sales/meetings/8"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(restoreMutate).not.toHaveBeenCalled();
  });

  it("opens a new restore confirmation without the last one's error", async () => {
    restoreMutate.mockRejectedValueOnce(new Error("Not allowed"));
    state.testTranscript = { canReplace: true, parts: [replacedPart] };
    renderAt("/sales/meetings/7?tab=transcript");
    await userEvent.click(screen.getByRole("button", { name: "Restore original" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Restore original" }));
    expect(await within(dialog).findByText("Not allowed")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await userEvent.click(screen.getByRole("button", { name: "Restore original" }));
    expect(await screen.findByRole("dialog")).not.toHaveTextContent("Not allowed");
  });

  it("gives the timeline of a call without recording parts the replaced lines", () => {
    state.recordings = [];
    state.testTranscript = { canReplace: false, parts: [replacedPart] };
    renderAt("/sales/meetings/7?tab=transcript");
    expect(screen.getByText("timeline of 1 lines")).toBeInTheDocument();
  });

  it("leaves the timeline of a call without recording parts to read its own transcript otherwise", () => {
    state.recordings = [];
    renderAt("/sales/meetings/7?tab=transcript");
    expect(screen.getByText("timeline")).toBeInTheDocument();
  });
});
