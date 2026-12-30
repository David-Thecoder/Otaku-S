alter table public.quiz_session_questions add column if not exists question_started_at timestamptz;
alter table public.answers add column if not exists client_time_remaining integer;
alter table public.answers add column if not exists is_timeout boolean not null default false;
alter table public.answers alter column selected_option drop not null;
alter table public.answers drop constraint if exists answers_selected_option_check;
alter table public.answers add constraint answers_selected_option_check check (
  (is_timeout and selected_option is null) or
  (not is_timeout and selected_option in ('A','B','C','D'))
);
create index if not exists quiz_session_questions_session_order_idx on public.quiz_session_questions(quiz_session_id,question_order);
create index if not exists answers_session_user_idx on public.answers(quiz_session_id,user_id);
