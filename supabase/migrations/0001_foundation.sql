-- Phase 1 foundation: organizations, memberships, RLS
create extension if not exists pgcrypto;
create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);
create table memberships (
  organization_id uuid not null references organizations(id) on delete restrict,
  user_id uuid not null,
  role text not null check (role in ('owner','admin','staff')),
  status text not null default 'active' check (status in ('invited','active','removed')),
  primary key (organization_id, user_id)
);
alter table organizations enable row level security;
alter table memberships enable row level security;
