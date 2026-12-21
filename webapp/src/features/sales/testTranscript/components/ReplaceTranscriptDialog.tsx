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

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@wso2/oxygen-ui";
import { describeError } from "../../util/salesError";
import type { ReplaceTestTranscriptRequest } from "../types";
import { describeParsedLines, parseTranscriptText } from "../util/parseTranscriptText";

export interface ReplaceablePart {
  transcriptName: string;
  label: string;
}

/**
 * Type the text a transcript part should say. The text is checked as it is typed, and what the
 * backend refuses is shown here, under the field, so the text is not lost.
 */
export default function ReplaceTranscriptDialog({
  open,
  parts,
  defaultTranscriptName,
  participants,
  onClose,
  onSave,
}: {
  open: boolean;
  parts: ReplaceablePart[];
  /** The part the transcript tab is showing. */
  defaultTranscriptName: string;
  /** Who was on the call, so the speakers can be named to match. */
  participants: string[];
  onClose: () => void;
  /** Saves the replacement; rejects with the reason it was refused. */
  onSave: (request: ReplaceTestTranscriptRequest) => Promise<void>;
}) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  // A save outlives the dialog when the page moves on to another call: it then closes nothing.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const transcriptName = parts.some((p) => p.transcriptName === chosen) ? (chosen as string) : defaultTranscriptName;
  const parsed = useMemo(() => (text.trim() ? parseTranscriptText(text) : null), [text]);

  const save = async () => {
    if (!parsed?.ok) return;
    setSaving(true);
    setFailure(null);
    try {
      await onSave({ transcriptName, lines: parsed.lines });
      if (!mounted.current) return;
      setText("");
      setChosen(null);
      onClose();
    } catch (error: unknown) {
      if (mounted.current) setFailure(describeError(error));
    } finally {
      if (mounted.current) setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="md">
      <DialogTitle>Replace transcript (test)</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {parts.length > 1 && (
            <TextField
              select
              size="small"
              label="Transcript part"
              value={transcriptName}
              onChange={(e) => setChosen(e.target.value)}
              disabled={saving}
            >
              {parts.map((part) => (
                <MenuItem key={part.transcriptName} value={part.transcriptName}>
                  {part.label}
                </MenuItem>
              ))}
            </TextField>
          )}
          <TextField
            multiline
            minRows={10}
            maxRows={20}
            fullWidth
            label="Transcript text"
            placeholder={"[00:05] Jane Doe: We use Kong today.\nTester Two: How many gateways?"}
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={saving}
            slotProps={{ htmlInput: { "aria-label": "Transcript text" } }}
          />
          <Typography variant="caption" color="text.secondary">
            One line per utterance: Speaker: text. Start a line with [mm:ss] or [hh:mm:ss] to say when it was
            spoken; a line without a time follows the one above by its length. Times cannot go backwards.
            Blank lines are ignored.
          </Typography>
          {participants.length > 0 && (
            <Typography variant="caption" color="text.secondary">
              Participants: {participants.join(", ")}. Use their real names as speakers: Echo tells WSO2 from
              customer by matching names to participants.
            </Typography>
          )}
          {parsed &&
            (parsed.ok ? (
              <Typography variant="body2">{describeParsedLines(parsed.lines)}</Typography>
            ) : (
              <Typography variant="body2" color="error">
                {parsed.error.line === null ? "" : `Line ${parsed.error.line}: `}
                {parsed.error.message}
              </Typography>
            ))}
          {failure && <Alert severity="error">{failure}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button variant="contained" onClick={() => void save()} disabled={saving || !parsed?.ok}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
