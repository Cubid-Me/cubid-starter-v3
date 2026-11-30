create table if not exists cubid_credential_events (
  dapp_id text not null,
  event_id text not null,
  dapp_user_uuid uuid not null,
  credential_type text not null check (credential_type in ('email', 'phone', 'evm')),
  credential_status text not null check (credential_status in ('greylisted', 'blacklisted')),
  origin text not null check (origin in ('this_request', 'pre_existing')),
  event_created_at timestamptz not null,
  merge_url text,
  notification_pending boolean not null,
  primary key (dapp_id, event_id)
);

create index if not exists cubid_credential_pending_notifications
  on cubid_credential_events (event_created_at)
  where notification_pending;

revoke all on cubid_credential_events from public;
