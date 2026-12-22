-- Agreed with the owner on 22/12/2026:
-- 1. people.updated_at changes by itself on every edit.
-- 2. History is kept for contacts, reminders and app_users (never the PIN).
-- 3. A change to a recorded table is refused unless app.user_id says who made it.

-- Keep the earlier version of every changed record, and insist on knowing who changed it.
-- Columns named as trigger arguments (for example pin_hash) are left out of the history.
create or replace function record_change() returns trigger language plpgsql as $$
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
