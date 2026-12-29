create table if not exists emergency_contacts (
  id uuid primary key,
  employee_name text not null,
  primary_name text not null,
  primary_phone text not null,
  primary_relation text not null,
  secondary_name text,
  secondary_phone text,
  secondary_relation text,
  signed_date date not null,
  signed_at timestamptz not null default now(),
  signature_png bytea not null,
  pdf_bytes bytea not null,
  email_sent boolean not null default false,
  email_error text,
  created_at timestamptz not null default now()
);

create index if not exists emergency_contacts_signed_at_idx
  on emergency_contacts (signed_at desc);
