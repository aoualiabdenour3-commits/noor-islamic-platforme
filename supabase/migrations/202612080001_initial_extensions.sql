create extension if not exists "pgcrypto";

create type public.publishing_status as enum (
  'draft',
  'review',
  'published',
  'archived'
);

create type public.admin_role as enum (
  'super_admin',
  'content_editor',
  'moderator'
);

create type public.learning_status as enum (
  'not_started',
  'in_progress',
  'completed'
);
