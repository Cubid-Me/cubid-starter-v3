import { NextRequest, NextResponse } from "next/server";

import { asRecord, readCredentialStatus } from "@/lib/cubid/credential-status";
import { getReferenceFixture, referenceAccountId } from "@/lib/cubid/reference-account";
import { createServerCubidClient } from "@/lib/cubid/server";
import {
  assertSiwcDiscoveryIssuer,
  getSiwcDemoConfig,
  getSiwcRequestOrigin,
  readSessionCookie,
  setSessionCookie,
} from "@/lib/cubid/siwc-demo";

function json(payload: unknown, status = 200) {
  return NextResponse.json(payload, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== getSiwcRequestOrigin(request)) {
    return json({ ok: false, error: "origin_mismatch" }, 403);
  }

  const cubid = createServerCubidClient();
  const fixture = getReferenceFixture();
  const siwc = getSiwcDemoConfig(request);

  if (!cubid.configured || !fixture || !siwc.configured) {
    return json(
      {
        ok: false,
        mode: "not_configured",
        missing: [
          ...(!cubid.configured ? cubid.missing : []),
          ...(!fixture ? ["CUBID_DEMO_SUBJECT", "CUBID_DEMO_EMAIL"] : []),
          ...(!siwc.configured ? siwc.missing : []),
        ],
      },
      503,
    );
  }

  const session = readSessionCookie(request);
  if (!session || session.expiresAt === null || session.expiresAt <= Date.now()) {
    return json({ ok: false, error: "sign_in_required" }, 401);
  }
  try {
    assertSiwcDiscoveryIssuer(siwc.issuer, session.issuer);
  } catch {
    return json({ ok: false, error: "fixture_not_allowed" }, 403);
  }
  if (session.clientId !== siwc.clientId ||
      session.subject !== fixture.subject ||
      session.app?.accountId !== referenceAccountId(siwc.issuer, siwc.clientId, fixture.subject)) {
    return json({ ok: false, error: "fixture_not_allowed" }, 403);
  }

  const body = asRecord(await request.json().catch(() => null));
  const operation = body?.operation;
  if (!body || Object.keys(body).some(key => key !== "operation")) {
    return json({ ok: false, error: "unsupported_request_fields" }, 400);
  }

  try {
    if (operation === "ensure-user") {
      const user = await cubid.client.ensureUserByEmail({ email: fixture.email });
      if (user.error || !/^[A-Za-z0-9_-]{1,128}$/u.test(user.userId)) {
        return json({ ok: false, error: "invalid_cubid_response" }, 502);
      }
      const response = json({
        ok: true,
        operation,
        result: {
          isNewAppUser: user.isNewAppUser,
          userId: user.userId,
          credentialStatus: readCredentialStatus(user.raw.credential_status),
        },
      });
      setSessionCookie(response, request, { ...session, demoUserId: user.userId });
      return response;
    }

    const userId = session.demoUserId;
    if (!userId) return json({ ok: false, error: "resolve_user_first" }, 409);

    if (operation === "identity") {
      const identity = await cubid.client.fetchIdentity({ userId });

      return json({
        ok: true,
        operation,
        result: {
          stampDetails: identity.stampDetails.map((stamp) => ({
            stampType: stamp.stampType,
            status: stamp.status,
            valuePresent: stamp.value != null,
          })),
        },
      });
    }

    if (operation === "score") {
      const score = await cubid.client.fetchScore({ userId });

      return json({
        ok: true,
        operation,
        result: {
          cubidScore: score.cubidScore,
          scoringSchema: score.scoringSchema,
        },
      });
    }

    if (operation === "stamps") {
      const stamps = await cubid.client.fetchStamps({ userId });

      return json({
        ok: true,
        operation,
        result: {
          stamps: stamps.allStamps.map((stamp) => ({
            isValid: stamp.isValid,
            stampType: stamp.stampType,
            stampTypeId: stamp.stampTypeId,
            valuePresent: (stamp.uniqueValue ?? stamp.identity) != null,
          })),
        },
      });
    }

    const recoveryBundleId = process.env.CUBID_DEMO_RECOVERY_BUNDLE_ID?.trim();
    const providerKey = process.env.CUBID_DEMO_RECOVERY_PROVIDER_KEY?.trim() || undefined;
    if ((operation === "recovery-status" || operation === "start-recovery-release") &&
        !recoveryBundleId) {
      return json({ ok: false, error: "recovery_fixture_not_configured" }, 503);
    }
    if (operation === "recovery-status") {
      const bundle = await cubid.client.getRecoveryBundleStatus({
        providerKey,
        recoveryBundleId,
        userId,
      });

      return json({
        ok: true,
        operation,
        result: {
          bundleVersion: bundle.bundle.bundleVersion,
          createdAt: bundle.bundle.createdAt,
          expiresAt: bundle.bundle.expiresAt,
          lastReleasedAt: bundle.bundle.lastReleasedAt,
          providerKey: bundle.bundle.providerKey,
          recoveryBundleId: bundle.bundle.recoveryBundleId,
          status: bundle.bundle.status,
          updatedAt: bundle.bundle.updatedAt,
        },
      });
    }

    if (operation === "start-recovery-release") {
      const release = await cubid.client.startRecoveryBundleRelease({
        providerKey,
        recoveryBundleId,
        userId,
      });

      return json({
        ok: true,
        operation,
        result: {
          expiresAt: release.releaseSession.expiresAt,
          recoveryBundleId: release.releaseSession.recoveryBundleId,
          recoverySessionId: release.releaseSession.recoverySessionId,
          status: release.releaseSession.status,
        },
      });
    }

    return json(
      { ok: false, error: "Unsupported Cubid server demo operation." },
      400,
    );
  } catch {
    return json({ ok: false, error: "cubid_request_failed" }, 502);
  }
}
