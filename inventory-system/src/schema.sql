create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text,
  role text check (role in ('admin','staff','manager'))  -- null = no access yet
);
create table categories (
  id bigint generated always as identity primary key,
  name text not null unique
);
create table products (
  id bigint generated always as identity primary key,
  name text not null,
  category_id bigint references categories,
  unit text not null default 'pcs',
  quantity int not null default 0 check (quantity >= 0),
  reorder_level int not null default 5 check (reorder_level >= 0)
);
create table transactions (
  id bigint generated always as identity primary key,
  product_id bigint not null references products,
  type text not null check (type in ('in','out')),
  quantity int not null check (quantity > 0),
  note text,
  user_id uuid not null default auth.uid() references profiles,
  created_at timestamptz not null default now()
);

create function my_role() returns text language sql stable security definer set search_path = public
as $$ select role from profiles where id = auth.uid() $$;

create function new_user() returns trigger language plpgsql security definer set search_path = public
as $$ begin insert into profiles (id, full_name) values (new.id, new.email); return new; end $$;
create trigger on_new_user after insert on auth.users for each row execute function new_user();

create function apply_stock() returns trigger language plpgsql security definer set search_path = public
as $$ begin
  update products set quantity = quantity + case new.type when 'in' then new.quantity else -new.quantity end
  where id = new.product_id;
  return new;
end $$;
create trigger on_transaction after insert on transactions for each row execute function apply_stock();

alter table profiles enable row level security;
alter table categories enable row level security;
alter table products enable row level security;
alter table transactions enable row level security;

create policy read_profiles on profiles for select to authenticated using (id = auth.uid() or my_role() is not null);
create policy read_categories on categories for select to authenticated using (my_role() is not null);
create policy admin_categories on categories for all to authenticated using (my_role() = 'admin') with check (my_role() = 'admin');
create policy read_products on products for select to authenticated using (my_role() is not null);
create policy add_products on products for insert to authenticated with check (my_role() = 'admin');
create policy edit_products on products for update to authenticated using (my_role() in ('admin','staff'));
create policy delete_products on products for delete to authenticated using (my_role() = 'admin');
create policy read_tx on transactions for select to authenticated using (my_role() is not null);
create policy add_tx on transactions for insert to authenticated with check (my_role() in ('admin','staff') and user_id = auth.uid());

-- quantity can only change through stock in / stock out
revoke insert, update on products from authenticated, anon;
grant insert (name, category_id, unit, reorder_level), update (name, category_id, unit, reorder_level) on products to authenticated;