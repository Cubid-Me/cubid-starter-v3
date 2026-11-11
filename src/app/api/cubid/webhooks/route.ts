import postgres from "postgres";
import { handleCredentialWebhook } from "@/lib/cubid/credential-webhook";

export const runtime = "nodejs";

let sql: ReturnType<typeof postgres> | undefined;

export function POST(request: Request) {
  const databaseUrl = process.env.CUBID_DEMO_DATABASE_URL;
  const secret = process.env.CUBID_WEBHOOK_SECRET;
  const dappId = process.env.CUBID_DAPP_ID;
  if (!databaseUrl || !secret || !dappId) {
    return Response.json({ result: "not_configured" }, {
      status: 503, headers: { "Cache-Control": "no-store" },
    });
  }

  return handleCredentialWebhook(request, {
    secret,
    dappId,
    async record(event) {
      sql ??= postgres(databaseUrl, { max: 1, idle_timeout: 10, prepare: false });
      await sql`
        insert into cubid_credential_events (
          dapp_id, event_id, dapp_user_uuid, credential_type, credential_status,
          origin, event_created_at, merge_url, notification_pending
        ) values (
          ${event.dappId}, ${event.eventId}, ${event.dappUserUuid}, ${event.credentialType},
          ${event.status}, ${event.origin}, ${event.createdAt}, ${event.mergeUrl},
          ${event.origin === "pre_existing"}
        ) on conflict (dapp_id, event_id) do nothing
      `;
    },
  });
}
