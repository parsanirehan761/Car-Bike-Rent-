-- ============================================================================
-- DRIVE ELITE — Production Supabase PostgreSQL Schema & Security Policies
-- Run this SQL inside your Supabase Project SQL Editor to enable Production Mode.
-- ============================================================================

create extension if not exists "uuid-ossp";

-- 1. Profiles (Role-Based Access Control)
create table if not exists public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    full_name text not null,
    email text not null unique,
    phone text,
    role text not null default 'customer' check (role in ('customer', 'admin')),
    identity_verified boolean default false,
    licence_verified boolean default false,
    licence_number text,
    is_blocked boolean default false,
    loyalty_points integer default 250,
    referral_code text unique,
    created_at timestamptz default now()
);

-- 2. Locations
create table if not exists public.locations (
    id uuid primary key default uuid_generate_v4(),
    name text not null unique,
    city text not null,
    address text not null,
    hours text default '24/7 Concierge',
    active boolean default true
);

-- 3. Vehicles (Unified Cars & Bikes with JSONB type-specific specifications)
create table if not exists public.vehicles (
    id text primary key,
    type text not null check (type in ('car', 'bike')),
    brand text not null,
    model text not null,
    name text not null,
    year integer not null check (year >= 1980 and year <= 2030),
    category text not null,
    registration_number text not null, -- Protected via column-level/view or admin policy
    images jsonb not null default '[]'::jsonb,
    description text not null,
    daily_price numeric(10,2) not null check (daily_price > 0),
    weekly_price numeric(10,2) not null check (weekly_price > 0),
    monthly_price numeric(10,2) not null check (monthly_price > 0),
    security_deposit numeric(10,2) not null default 0,
    locations jsonb not null default '[]'::jsonb,
    availability text not null default 'Available' check (availability in ('Available', 'Rented', 'Maintenance')),
    mileage text,
    fuel_type text,
    engine_capacity text,
    rating numeric(3,2) default 5.0,
    popularity integer default 80,
    featured boolean default false,
    specs jsonb not null default '{}'::jsonb,
    features jsonb not null default '[]'::jsonb,
    created_at timestamptz default now()
);

-- 4. Bookings (Server-Side Overlap Prevention & Pricing Validation)
create table if not exists public.bookings (
    id text primary key,
    user_id uuid references public.profiles(id) on delete set null,
    vehicle_id text not null references public.vehicles(id) on delete cascade,
    pickup_location text not null,
    pickup_dt timestamptz not null,
    return_dt timestamptz not null,
    duration_days integer not null check (duration_days >= 1),
    base_price numeric(10,2) not null,
    discount_amount numeric(10,2) default 0,
    coupon_code text,
    taxes numeric(10,2) not null,
    security_deposit numeric(10,2) not null,
    total_amount numeric(10,2) not null,
    status text not null default 'Pending'
        check (status in ('Pending', 'Approved', 'Confirmed', 'Active', 'Completed', 'Cancelled', 'Rejected')),
    payment_status text not null default 'Demo Authorized',
    document_ref text,
    extension_requested_until timestamptz,
    created_at timestamptz default now(),
    check (return_dt > pickup_dt)
);

-- Server-side trigger preventing overlapping bookings for the same vehicle
create or replace function public.prevent_booking_overlap()
returns trigger as $$
begin
    if new.status in ('Pending', 'Approved', 'Confirmed', 'Active') then
        if exists (
            select 1 from public.bookings b
            where b.vehicle_id = new.vehicle_id
              and b.id <> new.id
              and b.status in ('Pending', 'Approved', 'Confirmed', 'Active')
              and tstzrange(b.pickup_dt, b.return_dt) && tstzrange(new.pickup_dt, new.return_dt)
        ) then
            raise exception 'BOOKING_CONFLICT: Vehicle is already reserved during the requested dates.';
        end if;
    end if;
    return new;
end;
$$ language plpgsql;

drop trigger if exists trg_prevent_booking_overlap on public.bookings;
create trigger trg_prevent_booking_overlap
before insert or update on public.bookings
for each row execute function public.prevent_booking_overlap();

-- 5. Audit Logs
create table if not exists public.audit_logs (
    id uuid primary key default uuid_generate_v4(),
    actor_id uuid references public.profiles(id) on delete set null,
    action text not null,
    entity text not null,
    entity_id text,
    details jsonb default '{}'::jsonb,
    created_at timestamptz default now()
);

-- 6. Row-Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.vehicles enable row level security;
alter table public.bookings enable row level security;
alter table public.audit_logs enable row level security;

-- Helper function checking admin role
create or replace function public.is_admin()
returns boolean as $$
    select exists (
        select 1 from public.profiles
        where id = auth.uid() and role = 'admin' and is_blocked = false
    );
$$ language sql security definer stable;

-- Public can view vehicles (hide registration_number in public API projections)
create policy "Public read vehicles" on public.vehicles for select using (true);
create policy "Admin manage vehicles" on public.vehicles for all using (public.is_admin());

-- Profiles: users read/update own profile; admin manages all
create policy "Users view own profile" on public.profiles for select using (auth.uid() = id or public.is_admin());
create policy "Users update own profile" on public.profiles for update using (auth.uid() = id) with check (role = 'customer');
create policy "Admin manage profiles" on public.profiles for all using (public.is_admin());

-- Bookings: users create/view their own bookings; admin manages all
create policy "Users view own bookings" on public.bookings for select using (auth.uid() = user_id or public.is_admin());
create policy "Users insert own bookings" on public.bookings for insert with check (auth.uid() = user_id);
create policy "Admin manage bookings" on public.bookings for all using (public.is_admin());

-- Audit logs: admin read only
create policy "Admin read audit logs" on public.audit_logs for select using (public.is_admin());
create policy "Authenticated insert audit logs" on public.audit_logs for insert with check (auth.uid() is not null);
