create function set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
--> statement-breakpoint
-- Secrets never enter the log. Personal data is masked too: the log shows that it changed, not what it was.
create function mask_row(table_name text, row_data jsonb) returns jsonb language sql immutable as $$
  select coalesce(jsonb_object_agg(e.key, case
      when jsonb_typeof(e.value) = 'null' then e.value
      when e.key in ('password_hash', 'totp_secret_encrypted', 'totp_pending_secret_encrypted',
                     'token_hash', 'code_hash', 'tracking_code') then '"***"'::jsonb
      when table_name = 'customers' and e.key in ('name', 'whatsapp', 'notes') then '"***"'::jsonb
      when table_name = 'employees' and e.key in ('name', 'email') then '"***"'::jsonb
      when table_name = 'orders' and e.key = 'notes' then '"***"'::jsonb
      when table_name = 'feedback' and e.key = 'comment' then '"***"'::jsonb
      else e.value end), '{}'::jsonb)
  from jsonb_each(row_data) e
$$;
--> statement-breakpoint
create function log_change() returns trigger language plpgsql as $$
declare
  old_row jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  new_row jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  columns text[];
begin
  if tg_op = 'UPDATE' then
    select array_agg(n.key order by n.key) into columns
      from jsonb_each(new_row) n
      where n.key <> 'updated_at' and n.value is distinct from old_row -> n.key;
    if columns is null then return null; end if;
    old_row := (select jsonb_object_agg(e.key, e.value) from jsonb_each(old_row) e where e.key = any(columns));
    new_row := (select jsonb_object_agg(e.key, e.value) from jsonb_each(new_row) e where e.key = any(columns));
  end if;
  insert into change_logs (table_name, row_id, operation, changed_columns, before, after, changed_by)
  values (
    tg_table_name,
    coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id', to_jsonb(new) ->> 'order_date'),
    lower(tg_op), columns,
    case when old_row is not null then mask_row(tg_table_name, old_row) end,
    case when new_row is not null then mask_row(tg_table_name, new_row) end,
    nullif(current_setting('app.actor_id', true), '')::uuid
  );
  return null;
end $$;
--> statement-breakpoint
do $$
declare t text;
begin
  for t in select c.relname from pg_class c
           where c.relkind = 'r' and c.relnamespace = 'public'::regnamespace
  loop
    execute format('create trigger set_updated_at before update on %I for each row execute function set_updated_at()', t);
    if t <> 'change_logs' then
      execute format('create trigger log_change after insert or update or delete on %I for each row execute function log_change()', t);
    end if;
  end loop;
end $$;
