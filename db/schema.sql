-- School Nurse App: database tables (Postgres / Neon)
-- Better Auth creates its own login tables. app_users links to them.
--
-- Before each write, inside the same transaction, the server runs:
--   select set_config('app.user_id', '<app_users.id>', true);
-- so the audit log knows who made the change. Recorded tables refuse changes without it.
--
-- This file describes the whole design. The database is built from db/migrations/,
-- one numbered file per change. When this file changes, add a matching migration.

begin;

create table app_users (
  id            uuid primary key default gen_random_uuid(),
  auth_user_id  text not null unique,
  full_name     text not null,
  role          text not null check (role in ('nurse', 'head')),
  pin_hash      text,
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);

create table people (
  id              uuid primary key default gen_random_uuid(),
  kind            text not null check (kind in ('pupil', 'staff')),
  full_name       text not null,
  sex             text check (sex in ('F', 'M')),
  date_of_birth   date,
  class_name      text,
  -- 'unknown' is the parent's "Not known", different from blank (not recorded).
  blood_group     text check (blood_group in ('A+','A-','B+','B-','AB+','AB-','O+','O-','unknown')),
  genotype        text,
  conditions      text,
  surgeries       text,
  dietary_needs   text,
  vaccines        text[],
  prescriptions        text,         -- medicines already taken, and what for
  mobility_needs       text,         -- could slow evacuation in a fire
  menstruation         text check (menstruation in ('yes', 'no', 'not_applicable')),
  allergy_notes        text,         -- the parent's own words about allergies and treatment
  parent_form_at       timestamptz,  -- when the parent submitted the form
  agreements_accepted  boolean,      -- the four "I have read and understood" statements; null = not recorded
  notebook_number      text,         -- serial number from the old paper notebook
  -- "not_recorded" and "none" mean different things. Never merge them.
  allergy_status  text not null default 'not_recorded'
                  check (allergy_status in ('not_recorded', 'none', 'listed')),
  active          boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index people_name_idx on people (lower(full_name));

create table allergies (
  id         uuid primary key default gen_random_uuid(),
  person_id  uuid not null references people(id) on delete cascade,
  substance  text not null,
  reaction   text
);
create index allergies_person_idx on allergies (person_id);

create table contacts (
  id          uuid primary key default gen_random_uuid(),
  person_id   uuid not null references people(id) on delete cascade,
  full_name   text not null,
  relation    text,
  phone       text,
  email       text,
  is_primary  boolean not null default false,
  check (phone is not null or email is not null)
);
create index contacts_person_idx on contacts (person_id);

-- Which medicines a parent has agreed to. No row means "not recorded".
create table medicine_consents (
  id           uuid primary key default gen_random_uuid(),
  person_id    uuid not null references people(id) on delete cascade,
  medicine     text not null,
  allowed      boolean not null,
  school_year  text not null,
  recorded_at  timestamptz not null default now()
);
create unique index medicine_consents_once
  on medicine_consents (person_id, lower(medicine), school_year);

create table visits (
  id                  uuid primary key default gen_random_uuid(),
  person_id           uuid not null references people(id),
  occurred_at         timestamptz not null default now(),
  complaint           text not null,
  description         text,
  cause               text,
  place               text,
  temperature_c       numeric(3,1) check (temperature_c between 30 and 45),
  first_aid           text,
  follow_up           text,
  parent_informed_at  timestamptz,
  check_back_choice   text not null default 'not_chosen'
                      check (check_back_choice in ('not_chosen', 'set', 'not_needed')),
  status              text not null default 'open' check (status in ('open', 'closed')),
  closed_at           timestamptz,
  entered_by          uuid not null references app_users(id),
  entry_method        text not null default 'typed' check (entry_method in ('typed', 'voice')),
  removed_at          timestamptz,
  created_at          timestamptz not null default now(),
  check ((status = 'closed') = (closed_at is not null))
);
create index visits_time_idx on visits (occurred_at);
create index visits_person_idx on visits (person_id, occurred_at desc);

create table visit_updates (
  id           uuid primary key default gen_random_uuid(),
  visit_id     uuid not null references visits(id),
  happened_at  timestamptz not null default now(),
  note         text not null,
  entered_by   uuid not null references app_users(id),
  removed_at   timestamptz
);
create index visit_updates_visit_idx on visit_updates (visit_id, happened_at);

create table medicines_given (
  id               uuid primary key default gen_random_uuid(),
  visit_id         uuid not null references visits(id),
  medicine         text not null,
  dose             text not null,            -- exactly as the nurse stated it
  given_at         timestamptz not null default now(),
  given_by         uuid not null references app_users(id),
  override_reason  text,                     -- filled when consent was missing or refused
  removed_at       timestamptz
);
create index medicines_given_visit_idx on medicines_given (visit_id);

create table reminders (
  id                 uuid primary key default gen_random_uuid(),
  visit_id           uuid references visits(id),
  title              text not null,
  due_at             timestamptz not null,
  status             text not null default 'pending'
                     check (status in ('pending', 'done', 'cancelled')),
  version            integer not null default 1,   -- raised when moved; old calls are ignored
  times_sent         integer not null default 0,
  queue_message_id   text,
  created_by         uuid not null references app_users(id),
  finished_at        timestamptz,
  created_at         timestamptz not null default now()
);
create index reminders_due_idx on reminders (due_at) where status = 'pending';

create table push_devices (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references app_users(id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  created_at  timestamptz not null default now()
);

create table audit_log (
  id          bigint generated always as identity primary key,
  table_name  text not null,
  row_id      uuid not null,
  action      text not null,
  old_row     jsonb,
  new_row     jsonb,
  changed_by  uuid,
  changed_at  timestamptz not null default now()
);
create index audit_log_row_idx on audit_log (table_name, row_id, changed_at desc);

-- Keep the earlier version of every changed record, and insist on knowing who changed it.
-- Columns named as trigger arguments (for example pin_hash) are left out of the history.
create function record_change() returns trigger language plpgsql as $$
declare
  who uuid := nullif(current_setting('app.user_id', true), '')::uuid;
  hidden text[] := coalesce(tg_argv, '{}'::text[]);
begin
  if who is null then
    raise exception 'Refused: no user set for this change to %', tg_table_name
      using hint = 'Write through writeAs() in lib/db/write.ts, which sets app.user_id.';
  end if;

  insert into audit_log (table_name, row_id, action, old_row, new_row, changed_by)
  values (
    tg_table_name,
    case when tg_op = 'DELETE' then old.id else new.id end,
    tg_op,
    case when tg_op = 'INSERT' then null else to_jsonb(old) - hidden end,
    case when tg_op = 'DELETE' then null else to_jsonb(new) - hidden end,
    who
  );
  return null;
end $$;

create function touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger people_touch before update on people
  for each row execute function touch_updated_at();

create trigger people_audit after insert or update or delete on people
  for each row execute function record_change();
create trigger contacts_audit after insert or update or delete on contacts
  for each row execute function record_change();

-- Reminders: record creation, moves, finishing and cancelling, but not each repeat alert.
create trigger reminders_audit after insert or delete on reminders
  for each row execute function record_change();
create trigger reminders_audit_update after update on reminders
  for each row
  when (old.due_at is distinct from new.due_at
     or old.status is distinct from new.status
     or old.title is distinct from new.title
     or old.visit_id is distinct from new.visit_id)
  execute function record_change();

-- User accounts: record who exists and their role. The PIN hash never enters the history.
create trigger app_users_audit after insert or delete on app_users
  for each row execute function record_change('pin_hash');
create trigger app_users_audit_update after update on app_users
  for each row
  when (old.role is distinct from new.role
     or old.active is distinct from new.active
     or old.full_name is distinct from new.full_name
     or old.auth_user_id is distinct from new.auth_user_id)
  execute function record_change('pin_hash');
create trigger allergies_audit after insert or update or delete on allergies
  for each row execute function record_change();
create trigger consents_audit after insert or update or delete on medicine_consents
  for each row execute function record_change();
create trigger visits_audit after insert or update or delete on visits
  for each row execute function record_change();
create trigger updates_audit after insert or update or delete on visit_updates
  for each row execute function record_change();
create trigger medicines_audit after insert or update or delete on medicines_given
  for each row execute function record_change();

-- Closing or removing a visit cancels its waiting reminders.
create function cancel_visit_reminders() returns trigger language plpgsql as $$
begin
  if new.status = 'closed' or new.removed_at is not null then
    update reminders set status = 'cancelled', finished_at = now()
    where visit_id = new.id and status = 'pending';
  end if;
  return null;
end $$;
create trigger visits_cancel_reminders after update on visits
  for each row execute function cancel_visit_reminders();

-- Facts shown before a medicine is recorded. The nurse makes the decision.
create function medicine_check(p_person uuid, p_medicine text, p_school_year text)
returns table (allergy_status text, allergies text[], consent text, last_given_at timestamptz)
language sql stable as $$
  select
    p.allergy_status,
    (select array_agg(a.substance order by a.substance) from allergies a where a.person_id = p.id),
    coalesce(
      (select case when c.allowed then 'allowed' else 'refused' end
       from medicine_consents c
       where c.person_id = p.id
         and lower(c.medicine) = lower(p_medicine)
         and c.school_year = p_school_year),
      'not_recorded'),
    -- Any form counts: tablets and syrup share a first word, e.g. "Paracetamol".
    (select max(m.given_at)
     from medicines_given m join visits v on v.id = m.visit_id
     where v.person_id = p.id
       and v.removed_at is null and m.removed_at is null
       and split_part(lower(m.medicine), ' ', 1) = split_part(lower(p_medicine), ' ', 1))
  from people p where p.id = p_person
$$;

-- The daily log, in the same order as the paper book.
create view daily_log as
select
  v.id as visit_id,
  (v.occurred_at at time zone 'Africa/Lagos')::date as log_date,
  to_char(v.occurred_at at time zone 'Africa/Lagos', 'FMHH12:MI AM') as log_time,
  p.full_name, p.kind, p.class_name, p.sex,
  v.complaint, v.description, v.cause, v.place, v.first_aid,
  (select string_agg(m.medicine || ', ' || m.dose, '; ' order by m.given_at)
   from medicines_given m where m.visit_id = v.id and m.removed_at is null) as medicines,
  v.follow_up,
  (select string_agg(to_char(u.happened_at at time zone 'Africa/Lagos', 'FMHH12:MI AM') || ' ' || u.note,
                     '; ' order by u.happened_at)
   from visit_updates u where u.visit_id = v.id and u.removed_at is null) as updates,
  v.parent_informed_at, v.status, s.full_name as entered_by, v.occurred_at
from visits v
join people p on p.id = v.person_id
join app_users s on s.id = v.entered_by
where v.removed_at is null;

-- Sign-in (prompt 7)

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
  user_id     text not null references auth_users(id) on delete cascade,
  -- PIN lock (prompt 8), per device: locks after 10 minutes without use, 5 wrong PINs signs out.
  last_active_at  timestamptz not null default now(),
  pin_failures    integer not null default 0 check (pin_failures >= 0)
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

-- Parent form import (prompt 10): one row per import, so a whole import can be undone.
create table import_batches (
  id            uuid primary key default gen_random_uuid(),
  people_count  integer not null check (people_count >= 0),
  created_by    uuid not null references app_users(id),
  created_at    timestamptz not null default now(),
  undone_at     timestamptz,
  undone_by     uuid references app_users(id),
  check ((undone_at is null) = (undone_by is null))
);
create trigger import_batches_audit after insert or update or delete on import_batches
  for each row execute function record_change();

alter table people add column import_batch_id uuid references import_batches(id);
create index people_import_batch_idx on people (import_batch_id) where import_batch_id is not null;

-- Quick choices for New visit (prompt 11). Starter lists come from the layout of the paper daily log.
-- Starter lists come from the layout of the paper daily log. The nurse edits them in More.
create table quick_choices (
  id          uuid primary key default gen_random_uuid(),
  list        text not null check (list in ('complaint', 'place', 'cause', 'first_aid', 'follow_up')),
  label       text not null check (length(trim(label)) between 1 and 80),
  sort_order  integer not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);
create unique index quick_choices_once on quick_choices (list, lower(label));

insert into quick_choices (list, label, sort_order)
select l, x.label, x.n * 10
from (values
  ('complaint', array['Headache', 'Fever', 'Stomach ache', 'Cough', 'Dizziness or weakness', 'Minor cut or graze',
                      'Bump or bruise', 'Nosebleed', 'Something in the eye', 'Sprain or joint pain', 'Menstrual pain',
                      'Rash or itching', 'Vomiting', 'Toothache', 'Feeling unwell']),
  ('place', array['Classroom', 'Playground', 'Sports field', 'Hall', 'Stairs', 'Toilets', 'Dining room', 'Admin office',
                  'Car park (pick-up or drop-off)', 'School trip', 'Arrived unwell']),
  ('cause', array['Unknown', 'Fall', 'Bumped into someone', 'Sports', 'Illness', 'Menstruation', 'Food', 'Insect bite',
                  'Possibly stress']),
  ('first_aid', array['Rested in the clinic', 'Vital signs checked', 'Temperature taken', 'Wound cleaned', 'Wound dressed',
                      'Ice pack', 'Eye rinsed', 'Face mask given', 'Water given']),
  ('follow_up', array['Returned to class', 'Returned to duty post', 'Parent informed by message', 'Parent called',
                      'Sent home with parent', 'Referred to hospital'])
) as lists(l, labels)
cross join lateral unnest(labels) with ordinality as x(label, n);

-- Switched on after the starters, so every edit by the nurse is kept in the history.
create trigger quick_choices_audit after insert or update or delete on quick_choices
  for each row execute function record_change();

commit;
