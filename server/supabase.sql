-- Hookline schema for STORAGE_DRIVER=supabase. Paste into Supabase > SQL Editor > Run. Safe to re-run.
-- The server talks to Postgres only through the service_role key, which bypasses row level security.
do $$ declare t text; begin
  foreach t in array array['workspaces','projects','checkpoints','assets','variants','share_links','events'] loop
    execute format('create table if not exists %I (id text primary key, ws text, project_id text, slug text, created_at bigint not null, doc jsonb not null)', t);
    execute format('create index if not exists %I on %I(ws)', t||'_ws', t);
    execute format('create index if not exists %I on %I(project_id)', t||'_p', t);
    execute format('create index if not exists %I on %I(slug)', t||'_slug', t);
    execute format('create index if not exists %I on %I(created_at)', t||'_at', t);
    -- no policies on purpose: the public anon key can read or write nothing
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- Storage: public-read bucket "media" (the server also creates it on boot if missing).
insert into storage.buckets (id, name, public) values ('media', 'media', true) on conflict (id) do nothing;
