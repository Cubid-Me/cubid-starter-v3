"use client";

import Link from "next/link";
import { useState } from "react";
import { CubidAuthCallback, CubidAuthProvider } from "@cubid/auth-react";
import { ArrowLeft } from "lucide-react";
import { useBrowserCubidConfig } from "@/hooks/use-browser-cubid-config";
import { browserOidcFetch } from "@/lib/cubid/browser-oidc-fetch";
import { publicAuthError } from "@/lib/cubid/auth-public";

export default function CubidCallbackPage() {
  const publicConfig = useBrowserCubidConfig();
  const isConfigured =
    publicConfig.clientId && publicConfig.issuer && publicConfig.redirectUri;

  if (!isConfigured) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f6f7f4] px-6 text-[#141914]">
        <section className="w-full max-w-lg rounded-lg border border-[#d9ddd2] bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-semibold">Cubid callback</h1>
          <p className="mt-3 text-sm leading-6 text-[#596456]">
            Add the browser-safe OIDC values from `.env.example` before using
            the callback route.
          </p>
          <Link
            className="mt-5 inline-flex h-10 items-center rounded-md bg-[#1f6f50] px-4 text-sm font-semibold text-white"
            href="/"
          >
            Back to starter
          </Link>
        </section>
      </main>
    );
  }

  return (
    <CubidAuthProvider
      autoUserInfo
      fetch={browserOidcFetch}
      clientId={publicConfig.clientId}
      issuer={publicConfig.issuer}
      redirectUri={publicConfig.redirectUri}
    >
      <CallbackResult />
    </CubidAuthProvider>
  );
}

function CallbackResult() {
  const [phase, setPhase] = useState<"pending" | "success" | "error">("pending");
  return (
      <main className="flex min-h-screen items-center justify-center bg-[#f6f7f4] px-6 text-[#141914]">
        <section className="w-full max-w-lg rounded-lg border border-[#d9ddd2] bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-semibold">{phase === "error" ? "Cubid sign-in failed" : phase === "success" ? "Cubid sign-in complete" : "Completing Cubid sign-in"}</h1>
          <div className="mt-4 rounded-md border border-[#dce2d6] bg-[#f8faf6] p-4 text-sm leading-6">
            <CubidAuthCallback
              loadingFallback="Reading the Cubid callback..."
              onResolved={() => { setPhase("success"); window.history.replaceState(null, "", window.location.pathname); }}
              onError={() => { setPhase("error"); window.history.replaceState(null, "", window.location.pathname); }}
              errorFallback={error => {
                const safe = publicAuthError(error);
                return <div role="alert">
                  <p>{safe.message}</p>
                  <code className="mt-2 block text-xs">{safe.code}</code>
                </div>;
              }}
              successFallback={
                <div>
                  <p>Cubid sign-in is complete.</p>
                </div>
              }
            />
          </div>
          <Link className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#1f6f50] underline-offset-4 hover:underline" href="/#browser-demo">
            <ArrowLeft size={16} aria-hidden="true" /> Back to starter
          </Link>
        </section>
      </main>
  );
}
