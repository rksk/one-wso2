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

import { useEffect, useRef, useState } from "react";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from "@wso2/oxygen-ui";
import { describeError } from "../../util/salesError";

/** Asks before putting the original transcript part back. */
export default function RestoreTranscriptDialog({
  open,
  partLabel,
  onClose,
  onConfirm,
}: {
  open: boolean;
  partLabel: string;
  onClose: () => void;
  /** Restores the part; rejects with the reason it was refused. */
  onConfirm: () => Promise<void>;
}) {
  const [working, setWorking] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  // This dialog stays mounted between confirmations: a new one starts without the last one's error.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setFailure(null);
  }
  // A restore outlives the dialog when the page moves on to another call: it then closes nothing.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const confirm = async () => {
    setWorking(true);
    setFailure(null);
    try {
      await onConfirm();
      if (mounted.current) onClose();
    } catch (error: unknown) {
      if (mounted.current) setFailure(describeError(error));
    } finally {
      if (mounted.current) setWorking(false);
    }
  };

  return (
    <Dialog open={open} onClose={working ? undefined : onClose}>
      <DialogTitle>Restore original transcript?</DialogTitle>
      <DialogContent>
        <Typography variant="body2">
          {partLabel} goes back to the transcript from the recording, and Echo analyses it again. The text you
          entered is removed.
        </Typography>
        {failure && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {failure}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={working}>
          Cancel
        </Button>
        <Button variant="contained" onClick={() => void confirm()} disabled={working}>
          {working ? "Restoring…" : "Restore original"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
