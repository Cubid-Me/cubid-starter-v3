"use client";

import { useState, useTransition } from "react";
import { buildClearPassVerifyUrl } from "@cubid/browser";
import { createCubidCommsClient } from "@cubid/comms";
import {
  CubidAuthProvider,
  CubidSignInButton,
  CubidSignOutButton,
  useCubidAuth,
} from "@cubid/auth-react";
import { ClearPassVerifyButton } from "@cubid/react";
import { buildHostedRecoveryUrl } from "@cubid/wallet-recovery";
import { CubidRecoveryLaunchButton } from "@cubid/wallet-recovery-react";
import { getPublicCubidConfig } from "@/lib/cubid/config";
import { useBrowserCubidConfig } from "@/hooks/use-browser-cubid-config";
import { browserOidcFetch } from "@/lib/cubid/browser-oidc-fetch";
import { publicAuthError } from "@/lib/cubid/auth-public";
import {
  Bell,
  CheckCircle2,
  ExternalLink,
  Fingerprint,
  KeyRound,
  LoaderCircle,
  LogIn,
} from "lucide-react";

const publicConfig = getPublicCubidConfig();

const panelClass = "rounded-lg border border-[#dce2d6] p-4";

export function BrowserDemo({ resolvedUserId, recoverySessionId }: {
  resolvedUserId: string;
  recoverySessionId: string;
}) {
  const authConfig = useBrowserCubidConfig();
  const authReady = Boolean(
    authConfig.issuer && authConfig.clientId && authConfig.redirectUri,
  );
  return (
    <section id="browser-demo" className="min-w-0 scroll-mt-6 rounded-lg border border-[#d9ddd2] bg-white p-5 shadow-sm">
      <h2 className="flex items-center gap-3 text-xl font-semibold">
        <Fingerprint size={20} aria-hidden="true" />
        Browser UX demo
      </h2>
      <div className="mt-6 grid gap-4">
        {authReady ? (
          <CubidAuthProvider
            autoUserInfo
            fetch={browserOidcFetch}
            clientId={authConfig.clientId}
            issuer={authConfig.issuer}
            redirectUri={authConfig.redirectUri}
            scope={["openid", "profile", "email"]}
          >
            <BrowserIdentityDemo />
          </CubidAuthProvider>
        ) : (
          <CapabilitySetup
            name="Browser sign-in"
            settings="NEXT_PUBLIC_CUBID_OIDC_CLIENT_ID; register this origin's /auth/callback"
          />
        )}
        <PassportCommsDemo passportOrigin={publicConfig.passportBaseUrl} />
        <ClearPassDemo resolvedUserId={resolvedUserId} />
        <RecoveryDemo issuedSessionId={recoverySessionId} />
      </div>
    </section>
  );
}

function CapabilitySetup({
  name,
  settings,
}: {
  name: string;
  settings: string;
}) {
  return (
    <div className={panelClass}>
      <h3 className="text-sm font-semibold">{name}</h3>
      <p className="mt-2 break-words text-sm text-[#596456]">
        Required: {settings}
      </p>
    </div>
  );
}

export function PassportCommsDemo({ passportOrigin, getPassportAccessToken }: {
  passportOrigin: string;
  getPassportAccessToken?: () => Promise<string>;
}) {
  const [commsState, setCommsState] = useState<{
    result: unknown;
    status: "idle" | "loading" | "success" | "error";
  }>({ result: null, status: "idle" });
  const [isPending, startTransition] = useTransition();
  function loadCommsProfile() {
    if (!getPassportAccessToken) return;
    setCommsState({ result: null, status: "loading" });
    startTransition(async () => {
      try {
        const client = createCubidCommsClient({
          accessToken: await getPassportAccessToken(),
          baseUrl: passportOrigin,
        });
        const [channels, preferences] = await Promise.all([
          client.channels.list(),
          client.preferences.list(),
        ]);

        setCommsState({
          result: {
            channels: channels.channels.map((channel) => ({
              channelId: channel.channelId,
              channelType: channel.channelType,
              isDefault: channel.isDefault,
              status: channel.status,
              verificationStatus: channel.verificationStatus,
            })),
            preferences: preferences.preferences.map((preference) => ({
              categoryKey: preference.categoryKey,
              channelId: preference.channelId,
              mutedUntil: preference.mutedUntil,
              priorityFloor: preference.priorityFloor,
              status: preference.status,
            })),
          },
          status: "success",
        });
      } catch {
        setCommsState({
          result: "Unable to load Cubid comms profile.",
          status: "error",
        });
      }
    });
  }

  return (
    <div className={panelClass}>
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <Bell size={16} aria-hidden="true" />
        Notification channels and preferences
      </h3>
      {!passportOrigin || !getPassportAccessToken ? (
        <div>
          <p className="text-sm text-[#596456]">A Cubid Passport session is required.</p>
          {passportOrigin ? (
            <a href={passportOrigin} target="_blank" rel="noreferrer"
              className="mt-2 inline-block text-sm font-medium underline">Open Cubid Passport</a>
          ) : null}
        </div>
      ) : (
        <>
          <button
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-[#cfd6c7] bg-white px-4 text-sm font-semibold text-[#1d2a1e] disabled:cursor-not-allowed"
            disabled={isPending} onClick={loadCommsProfile} type="button"
          >
            {isPending ? <LoaderCircle className="animate-spin" size={16} aria-hidden="true" />
              : <Bell size={16} aria-hidden="true" />}
            Load preferences
          </button>
          {commsState.status !== "idle" && (
            <pre role="status" className="mt-3 max-h-56 overflow-auto rounded-md border p-3 text-xs leading-5">
              {commsState.status === "loading" ? "Loading preferences" : JSON.stringify(commsState.result, null, 2)}
            </pre>
          )}
        </>
      )}
    </div>
  );
}

function BrowserIdentityDemo() {
  const auth = useCubidAuth();
  return (
      <div className="rounded-lg border border-[#dce2d6] bg-[#f8faf6] p-4">
        <div className="flex flex-wrap items-center gap-3">
          {auth.isAuthenticated ? (
            <CubidSignOutButton logoutOptions={{ performRedirect: false }} className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-[#cfd6c7] bg-white px-4 text-sm font-semibold text-[#1d2a1e] transition hover:bg-[#eef3eb]">
              Clear browser session
            </CubidSignOutButton>
          ) : (
            <CubidSignInButton className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-[#1f6f50] px-4 text-sm font-semibold text-white transition hover:bg-[#18593f]">
              <span className="inline-flex items-center gap-2">
                <LogIn size={16} aria-hidden="true" />
                Browser sign-in with Cubid
              </span>
            </CubidSignInButton>
          )}
          <span className="inline-flex items-center gap-2 text-sm text-[#596456]">
            <CheckCircle2
              size={16}
              aria-hidden="true"
              className={
                auth.isAuthenticated ? "text-[#1f6f50]" : "text-[#9ca696]"
              }
            />
            {auth.status}
          </span>
        </div>

        {auth.error ? (
          <div role="alert" className="mt-3 break-words rounded-md border border-[#e0b7ad] bg-[#fff7f5] p-3 text-sm text-[#713022]">
            <p>{publicAuthError(auth.error).message}</p>
            <code className="mt-1 block text-xs">{publicAuthError(auth.error).code}</code>
          </div>
        ) : null}

        <pre className="mt-4 max-h-64 overflow-auto rounded-md border border-[#dce2d6] bg-white p-3 text-xs leading-5 text-[#263026]">
          {JSON.stringify(
            {
              accessTokenPresent: Boolean(auth.session?.accessToken),
              identityClaimsPresent: Boolean(auth.session?.idTokenClaims),
              userInfoPresent: Boolean(auth.session?.userInfo),
              scope: auth.session?.scope ?? [],
            },
            null,
            2,
          )}
        </pre>
      </div>
  );
}

function ClearPassDemo({ resolvedUserId }: { resolvedUserId: string }) {
  const [manualId, setManualId] = useState<string | null>(null);
  const userId = resolvedUserId || manualId || "";
  if (!publicConfig.clearPassPageId || !publicConfig.passportBaseUrl) {
    return (
      <CapabilitySetup
        name="ClearPass Verify"
        settings="NEXT_PUBLIC_CUBID_CLEARPASS_PAGE_ID"
      />
    );
  }
  const hostedUrl = userId.trim()
    ? buildClearPassVerifyUrl({
        pageId: publicConfig.clearPassPageId,
        passportOrigin: publicConfig.passportBaseUrl,
        userId: userId.trim(),
      })
    : null;
  return (
    <div className={`${panelClass} cubid-widget-shell`}>
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <ExternalLink size={16} aria-hidden="true" />
        ClearPass Verify
      </h3>
      <label className="mb-3 grid gap-2 text-sm font-medium">
        App-scoped Cubid ID from the server demo
        <input
          className="h-11 rounded-md border border-[#cfd6c7] px-3 text-sm"
          value={userId}
          readOnly={Boolean(resolvedUserId)}
          onChange={(event) => setManualId(event.target.value)}
        />
      </label>
      {hostedUrl ? (
        <>
          <ClearPassVerifyButton
            className="cubid-hosted-widget"
            pageId={publicConfig.clearPassPageId}
            passportOrigin={publicConfig.passportBaseUrl}
            userId={userId.trim()}
          />
          <a
            className="mt-3 inline-flex text-sm font-medium text-[#1f6f50] underline"
            href={hostedUrl}
            rel="noreferrer"
            target="_blank"
          >
            Open URL built by @cubid/browser
          </a>
        </>
      ) : null}
    </div>
  );
}

function RecoveryDemo({ issuedSessionId }: { issuedSessionId: string }) {
  const [manualSessionId, setManualSessionId] = useState("");
  const recoverySessionId = issuedSessionId || manualSessionId.trim();
  if (!publicConfig.passportBaseUrl) {
    return (
      <CapabilitySetup
        name="Hosted wallet recovery"
        settings="NEXT_PUBLIC_CUBID_PASSPORT_BASE_URL"
      />
    );
  }
  let hostedUrl: string | null = null;
  try {
    if (recoverySessionId) hostedUrl = buildHostedRecoveryUrl({
      passportOrigin: publicConfig.passportBaseUrl,
      recoverySessionId,
    });
  } catch {
    // Keep an invalid manual session from enabling either launcher.
  }
  return (
    <div className="rounded-lg border border-[#dce2d6] p-4">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <KeyRound size={16} aria-hidden="true" />
        Hosted recoverable-wallet recovery
      </div>
      {issuedSessionId ? <p role="status" className="text-sm">Recovery session ready</p> : (
      <label className="grid gap-2 text-sm font-medium">
        Recovery session id from the server helper
        <input
          className="h-11 rounded-md border border-[#cfd6c7] px-3 text-sm outline-none focus:border-[#1f6f50]"
          onChange={(event) => setManualSessionId(event.target.value)}
          placeholder="rw_release_..."
          value={manualSessionId}
        />
      </label>)}
      <CubidRecoveryLaunchButton
        className="mt-3 inline-flex h-10 items-center justify-center gap-2 rounded-md bg-[#1f6f50] px-4 text-sm font-semibold text-white transition hover:bg-[#18593f] disabled:cursor-not-allowed disabled:bg-[#a8b6a1]"
        disabled={!hostedUrl}
        passportOrigin={publicConfig.passportBaseUrl}
        recoverySessionId={recoverySessionId}
      >
        Open recovery flow
      </CubidRecoveryLaunchButton>
      {hostedUrl ? (
        <a href={hostedUrl} target="_blank" rel="noreferrer"
          className="ml-3 inline-block text-sm underline">Open hosted recovery URL</a>
      ) : null}
    </div>
  );
}
