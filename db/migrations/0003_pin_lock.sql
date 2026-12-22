-- PIN lock (prompt 8), agreed with the owner on 22/12/2026.
-- The lock is kept per device (per sign-in session) and checked on the server.
alter table auth_sessions
  add column last_active_at timestamptz not null default now(),  -- locks after 10 minutes without use
  add column pin_failures integer not null default 0 check (pin_failures >= 0);  -- 5 wrong PINs signs this device out
