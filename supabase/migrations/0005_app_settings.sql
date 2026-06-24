-- Operator-configurable provider settings.
-- Values are stored server-side. Public-safe values are exposed only through
-- narrow API responses.

create table if not exists public.app_settings (
  key text primary key,
  value text not null,
  "updatedAt" timestamptz not null default now()
);

create or replace function public.touch_app_settings_updated_at()
returns trigger
language plpgsql
as $$
begin
  new."updatedAt" = now();
  return new;
end;
$$;

drop trigger if exists app_settings_touch_updated_at on public.app_settings;
create trigger app_settings_touch_updated_at
before update on public.app_settings
for each row execute procedure public.touch_app_settings_updated_at();
