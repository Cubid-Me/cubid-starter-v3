"use client";

import { useState } from "react";
import { BrowserDemo } from "./browser-demo";
import { ServerDemo } from "./server-demo";

export function ReferenceDemos() {
  const [resolvedUserId, setResolvedUserId] = useState("");
  const [recoverySessionId, setRecoverySessionId] = useState("");

  return (
    <>
      <ServerDemo onUserResolved={setResolvedUserId} onRecoveryStarted={setRecoverySessionId} />
      <BrowserDemo resolvedUserId={resolvedUserId} recoverySessionId={recoverySessionId} />
    </>
  );
}
