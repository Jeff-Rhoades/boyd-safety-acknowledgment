create table if not exists acknowledgments (
  id uuid primary key,
  employee_name text not null,
  start_date date not null,
  typed_name text not null,
  signed_date date not null,
  signed_at timestamptz not null default now(),
  ack_manual boolean not null,
  ack_safety boolean not null,
  ack_orientation boolean not null,
  signature_png bytea not null,
  pdf_bytes bytea not null,
  email_sent boolean not null default false,
  email_error text,
  created_at timestamptz not null default now()
);

create index if not exists acknowledgments_signed_at_idx
  on acknowledgments (signed_at desc);

create table if not exists app_runtime_secrets (
  name text primary key,
  value text not null,
  created_at timestamptz not null default now()
);
