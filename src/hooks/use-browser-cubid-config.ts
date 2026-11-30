"use client";

import { useSyncExternalStore } from "react";
import { getPublicCubidConfig } from "@/lib/cubid/config";

const subscribe = () => () => {};
const getOrigin = () => window.location.origin;
const getServerOrigin = () => "";

export function useBrowserCubidConfig() {
  const origin = useSyncExternalStore(subscribe, getOrigin, getServerOrigin);
  return getPublicCubidConfig(origin);
}
