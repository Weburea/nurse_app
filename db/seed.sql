-- Invented people for the TEST branch only. Do not replace these with real records.
-- Load with: node scripts/seed-test.mjs (it refuses to run against the real branch).
-- Visit times are placed on today's date in Lagos, so Today always has something to show.
begin;

-- Today in Lagos at a given time, as a timestamptz.
create function pg_temp.today_at(t time, days_ago int default 0) returns timestamptz
language sql stable as $$
  select (((now() at time zone 'Africa/Lagos')::date - days_ago) + t) at time zone 'Africa/Lagos'
$$;

-- The current school year (September to August) in Lagos, for example 2026/2027.
create function pg_temp.school_year() returns text language sql stable as $$
  select case when extract(month from now() at time zone 'Africa/Lagos') >= 9
    then extract(year from now() at time zone 'Africa/Lagos')::int || '/' || (extract(year from now() at time zone 'Africa/Lagos')::int + 1)
    else (extract(year from now() at time zone 'Africa/Lagos')::int - 1) || '/' || extract(year from now() at time zone 'Africa/Lagos')::int end
$$;

-- Every change needs a user, so the test nurse records her own account first.
select set_config('app.user_id', '00000000-0000-0000-0000-000000000001', true);

-- Login accounts with no password: test users cannot sign in. Tests make their own.
insert into auth_users (id, name, email, email_verified) values
  ('test-nurse', 'Test Nurse', 'test.nurse@example.com', true),
  ('test-head', 'Test Head', 'test.head@example.com', true);

insert into app_users (id, auth_user_id, full_name, role) values
  ('00000000-0000-0000-0000-000000000001', 'test-nurse', 'Test Nurse', 'nurse'),
  ('00000000-0000-0000-0000-000000000002', 'test-head', 'Test Head', 'head');

insert into people (id, kind, full_name, sex, date_of_birth, class_name, blood_group, genotype, conditions, allergy_status) values
  -- Allergy listed, consent for syrup, refusal for tablets
  ('10000000-0000-0000-0000-000000000001', 'pupil', 'Tobi Sample', 'M', '2018-03-05', 'Grade 2', 'O+', 'AA', null, 'listed'),
  -- Allergies never recorded: must show "Not recorded", never "None"
  ('10000000-0000-0000-0000-000000000002', 'pupil', 'Ada Example', 'F', '2019-11-20', 'Grade 1', null, null, null, 'not_recorded'),
  -- Staff with "none" recorded on purpose
  ('10000000-0000-0000-0000-000000000003', 'staff', 'Mr Test Teacher', 'M', null, null, null, null, null, 'none'),
  ('10000000-0000-0000-0000-000000000004', 'pupil', 'Ngozi Demo', 'F', '2023-06-14', 'Toddler Class', 'A+', null, null, 'none'),
  ('10000000-0000-0000-0000-000000000005', 'pupil', 'Kayode Placeholder', 'M', '2021-02-02', 'Casa', 'B+', 'AS', 'Asthma', 'listed'),
  ('10000000-0000-0000-0000-000000000006', 'staff', 'Mrs Sample Assistant', 'F', null, null, null, null, null, 'not_recorded');

insert into allergies (person_id, substance, reaction) values
  ('10000000-0000-0000-0000-000000000001', 'Milk', null),
  ('10000000-0000-0000-0000-000000000005', 'Peanuts', 'Rash');

insert into contacts (person_id, full_name, relation, phone, email, is_primary) values
  ('10000000-0000-0000-0000-000000000001', 'Parent Sample', 'Mother', null, 'parent@example.com', true),
  ('10000000-0000-0000-0000-000000000002', 'Guardian Example', 'Father', '+234 800 000 0002', null, true),
  ('10000000-0000-0000-0000-000000000004', 'Parent Demo', 'Mother', '+234 800 000 0004', 'demo.parent@example.com', true),
  ('10000000-0000-0000-0000-000000000005', 'Parent Placeholder', 'Father', '+234 800 000 0005', null, true);

-- Names follow the parent form's tick boxes.
insert into medicine_consents (person_id, medicine, allowed, school_year) values
  ('10000000-0000-0000-0000-000000000001', 'Paracetamol syrup', true, pg_temp.school_year()),
  ('10000000-0000-0000-0000-000000000001', 'Paracetamol tablets', false, pg_temp.school_year()),
  ('10000000-0000-0000-0000-000000000004', 'Cough sweets and throat lozenges', true, pg_temp.school_year()),
  ('10000000-0000-0000-0000-000000000004', 'Paracetamol syrup', true, pg_temp.school_year()),
  ('10000000-0000-0000-0000-000000000005', 'Emergency asthma inhaler', true, pg_temp.school_year());

insert into visits (id, person_id, occurred_at, complaint, description, cause, place, temperature_c,
                    first_aid, follow_up, parent_informed_at, check_back_choice, status, closed_at,
                    entered_by, entry_method) values
  -- Today: open, with a check-back
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', pg_temp.today_at('09:30'),
   'Headache', 'Headache, noticed in class', 'Unknown', 'Classroom', null,
   'Rested in the clinic', 'Returned to class', null, 'set', 'open', null,
   '00000000-0000-0000-0000-000000000001', 'voice'),
  -- Today: closed, parent informed
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000004', pg_temp.today_at('10:15'),
   'Grazed knee', 'Minor bleeding from a grazed knee', 'Fell while running', 'Playground', null,
   'Wound cleaned and dressed', 'Returned to the classroom', pg_temp.today_at('10:40'), 'not_needed', 'closed', pg_temp.today_at('10:30'),
   '00000000-0000-0000-0000-000000000001', 'typed'),
  -- Today: open, temperature recorded, parent informed, check-back set
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', pg_temp.today_at('11:00'),
   'Fever', 'Fever and tiredness', 'Unknown', 'Classroom', 37.8,
   'Rested in the clinic, vital signs checked', 'Message sent to parent', pg_temp.today_at('11:10'), 'set', 'open', null,
   '00000000-0000-0000-0000-000000000001', 'typed'),
  -- Today: staff, closed
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000003', pg_temp.today_at('12:10'),
   'Cough', 'Headache and cough', '? stress', 'Admin office', null,
   'Face mask given', 'Returned to duty post', null, 'not_needed', 'closed', pg_temp.today_at('12:20'),
   '00000000-0000-0000-0000-000000000001', 'typed'),
  -- Yesterday: closed
  ('20000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000006', pg_temp.today_at('14:00', 1),
   'Dizziness', 'Weakness and dizziness', '? stress', 'Carpool pick-up', null,
   'Vital signs checked, rested', 'Returned to duty post', null, 'not_needed', 'closed', pg_temp.today_at('14:30', 1),
   '00000000-0000-0000-0000-000000000001', 'typed'),
  -- Three days ago: closed
  ('20000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000005', pg_temp.today_at('10:00', 3),
   'Something in the eye', 'Dust in the left eye', 'Unknown', 'Playground', null,
   'Eye rinsed under running water', 'Returned to the classroom', pg_temp.today_at('10:20', 3), 'not_needed', 'closed', pg_temp.today_at('10:20', 3),
   '00000000-0000-0000-0000-000000000001', 'typed');

insert into medicines_given (visit_id, medicine, dose, given_at, given_by) values
  ('20000000-0000-0000-0000-000000000001', 'Paracetamol syrup', 'dose as stated by nurse',
   pg_temp.today_at('09:35'), '00000000-0000-0000-0000-000000000001');

insert into visit_updates (visit_id, happened_at, note, entered_by) values
  ('20000000-0000-0000-0000-000000000001', pg_temp.today_at('10:05'), 'Feeling better',
   '00000000-0000-0000-0000-000000000001');

insert into reminders (visit_id, title, due_at, created_by) values
  ('20000000-0000-0000-0000-000000000001', 'Check on Tobi', pg_temp.today_at('10:00'),
   '00000000-0000-0000-0000-000000000001'),
  ('20000000-0000-0000-0000-000000000003', 'Check on Ada', pg_temp.today_at('13:00'),
   '00000000-0000-0000-0000-000000000001');

commit;
