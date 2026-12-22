-- Invented people for testing. Do not replace these with real records.
begin;

insert into app_users (id, auth_user_id, full_name, role) values
  ('00000000-0000-0000-0000-000000000001', 'test-nurse', 'Test Nurse', 'nurse'),
  ('00000000-0000-0000-0000-000000000002', 'test-head', 'Test Head', 'head');

select set_config('app.user_id', '00000000-0000-0000-0000-000000000001', true);

insert into people (id, kind, full_name, sex, date_of_birth, class_name, blood_group, allergy_status) values
  ('10000000-0000-0000-0000-000000000001', 'pupil', 'Tobi Sample',  'M', '2018-03-05', 'Grade 2', 'O+', 'listed'),
  ('10000000-0000-0000-0000-000000000002', 'pupil', 'Ada Example',  'F', '2019-11-20', 'Grade 1', null, 'not_recorded'),
  ('10000000-0000-0000-0000-000000000003', 'staff', 'Mr Test Teacher', 'M', null, null, null, 'none');

insert into allergies (person_id, substance) values
  ('10000000-0000-0000-0000-000000000001', 'Milk');

insert into contacts (person_id, full_name, relation, email, is_primary) values
  ('10000000-0000-0000-0000-000000000001', 'Parent Sample', 'Mother', 'parent@example.com', true);

insert into medicine_consents (person_id, medicine, allowed, school_year) values
  ('10000000-0000-0000-0000-000000000001', 'Paracetamol syrup', true, '2026/2027'),
  ('10000000-0000-0000-0000-000000000001', 'Paracetamol tablet', false, '2026/2027');

insert into visits (id, person_id, occurred_at, complaint, place, first_aid, follow_up, check_back_choice, entered_by, entry_method) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
   '2027-01-11 09:30+01', 'Headache', 'Classroom', 'Rested in the clinic', 'Returned to class', 'set',
   '00000000-0000-0000-0000-000000000001', 'voice'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000003',
   '2027-01-11 12:10+01', 'Cough', 'Admin office', 'Face mask given', 'Returned to duty post', 'not_needed',
   '00000000-0000-0000-0000-000000000001', 'typed');

insert into medicines_given (visit_id, medicine, dose, given_at, given_by) values
  ('20000000-0000-0000-0000-000000000001', 'Paracetamol syrup', 'dose as stated by nurse',
   '2027-01-11 09:35+01', '00000000-0000-0000-0000-000000000001');

insert into visit_updates (visit_id, happened_at, note, entered_by) values
  ('20000000-0000-0000-0000-000000000001', '2027-01-11 10:05+01', 'Feeling better',
   '00000000-0000-0000-0000-000000000001');

insert into reminders (visit_id, title, due_at, created_by) values
  ('20000000-0000-0000-0000-000000000001', 'Check on Tobi', '2027-01-11 10:00+01',
   '00000000-0000-0000-0000-000000000001');

commit;
