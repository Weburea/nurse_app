-- Quick choices for New visit (prompt 11), agreed with the owner on 23/12/2026.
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
