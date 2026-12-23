-- Parent form import (prompt 10), agreed with the owner on 22/12/2026.

-- One row per import, so a whole import can be undone. The uploaded file is never kept.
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

alter table people
  add column prescriptions        text,      -- medicines already taken, and what for
  add column mobility_needs       text,      -- could slow evacuation in a fire
  add column menstruation         text check (menstruation in ('yes', 'no', 'not_applicable')),
  add column allergy_notes        text,      -- the parent's own words about allergies and treatment
  add column parent_form_at       timestamptz,  -- when the parent submitted the form
  add column agreements_accepted  boolean,   -- the four "I have read and understood" statements; null = not recorded
  add column notebook_number      text,      -- serial number from the old paper notebook
  add column import_batch_id      uuid references import_batches(id);
create index people_import_batch_idx on people (import_batch_id) where import_batch_id is not null;

-- "Not known" is the parent's answer, different from blank (not recorded).
alter table people drop constraint people_blood_group_check;
alter table people add constraint people_blood_group_check
  check (blood_group in ('A+','A-','B+','B-','AB+','AB-','O+','O-','unknown'));
