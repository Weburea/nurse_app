-- Sign-in (prompt 7), agreed with the owner on 22/12/2026.
-- Better Auth's own tables, renamed with an auth_ prefix so they sit apart from app_users.
-- Columns follow Better Auth 1.7 core schema (user, session, account, verification, rateLimit).

create table auth_users (
  id              text primary key,
  name            text not null,
  email           text not null unique,
  email_verified  boolean not null default false,
  image           text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table auth_sessions (
  id          text primary key,
  expires_at  timestamptz not null,
  token       text not null unique,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  ip_address  text,
  user_agent  text,
  user_id     text not null references auth_users(id) on delete cascade
);
create index auth_sessions_user_idx on auth_sessions (user_id);

-- Passwords live here (provider_id = 'credential'), hashed with scrypt by Better Auth.
create table auth_accounts (
  id                        text primary key,
  account_id                text not null,
  provider_id               text not null,
  user_id                   text not null references auth_users(id) on delete cascade,
  access_token              text,
  refresh_token             text,
  id_token                  text,
  access_token_expires_at   timestamptz,
  refresh_token_expires_at  timestamptz,
  scope                     text,
  password                  text,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);
create index auth_accounts_user_idx on auth_accounts (user_id);

create table auth_verifications (
  id          text primary key,
  identifier  text not null,
  value       text not null,
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index auth_verifications_identifier_idx on auth_verifications (identifier);

-- Counts sign-in attempts, so repeated wrong passwords are slowed down on every server.
create table auth_rate_limits (
  id            text primary key,
  key           text not null unique,
  count         integer not null,
  last_request  bigint not null
);

-- Every app user is a signed-in Better Auth user.
alter table app_users
  add constraint app_users_auth_user_fk foreign key (auth_user_id) references auth_users(id);

-- Invite links (for a new user) and password reset links. One use each.
-- Only a hash of the secret is stored, so a copy of the database cannot be used to sign in.
create table one_time_links (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('invite', 'reset')),
  token_hash  text not null unique,
  role        text check (role in ('nurse', 'head')),   -- invite: the role the new user gets
  user_id     uuid references app_users(id),             -- reset: whose password
  created_by  uuid references app_users(id),             -- empty when made by the developer's script
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  used_at     timestamptz,
  check ((kind = 'invite' and role is not null and user_id is null)
      or (kind = 'reset' and user_id is not null and role is null))
);

create trigger one_time_links_audit after insert or update or delete on one_time_links
  for each row execute function record_change('token_hash');
