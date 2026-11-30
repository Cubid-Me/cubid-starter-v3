import "server-only";

import { createCubidApiClient } from "@cubid/core";
import { cubidDefaults, nonBlank } from "./config";

export type CubidServerConfig = {
  apiKey: string;
  baseUrl: string;
  dappId: string;
};

export function getCubidServerConfig():
  | { configured: true; config: CubidServerConfig }
  | { configured: false; missing: string[] } {
  const apiKey = nonBlank(process.env.CUBID_API_KEY);
  const dappId = nonBlank(process.env.CUBID_DAPP_ID);
  const baseUrl = nonBlank(process.env.CUBID_API_BASE_URL) ??
    nonBlank(process.env.NEXT_PUBLIC_CUBID_PASSPORT_BASE_URL) ??
    cubidDefaults.passportBaseUrl;
  const missing = [
    ...(!apiKey ? ["CUBID_API_KEY"] : []),
    ...(!dappId ? ["CUBID_DAPP_ID"] : []),
  ];

  if (missing.length > 0) {
    return { configured: false, missing };
  }

  return {
    configured: true,
    config: {
      apiKey: apiKey!,
      baseUrl,
      dappId: dappId!,
    },
  };
}

export function createServerCubidClient() {
  const result = getCubidServerConfig();

  if (!result.configured) {
    return result;
  }

  return {
    configured: true as const,
    client: createCubidApiClient(result.config),
  };
}
