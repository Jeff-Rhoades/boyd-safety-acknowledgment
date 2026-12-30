create table if not exists done_confirmations (
  token text primary key,
  employee_name text not null,
  task text not null,
  kind text not null default '',
  reference text not null default '',
  status text not null default 'sending',
  email_error text,
  confirmed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists done_confirmations_confirmed_at_idx
  on done_confirmations (confirmed_at desc);
