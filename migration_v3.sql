-- BadrX Bot — Migration v3 (safe update, no data loss)
-- Run this ONLY if you already have tables from a previous run

-- Update courses: mark design and heat transfer as inactive
UPDATE courses SET is_active = FALSE, price = 0 WHERE id = 2;
UPDATE courses SET is_active = FALSE, price = 0 WHERE id = 3;

-- Add missing columns to users (if not exist)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='tier') THEN
        ALTER TABLE users ADD COLUMN tier TEXT DEFAULT 'bronze';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='commission_rate') THEN
        ALTER TABLE users ADD COLUMN commission_rate DECIMAL(5,2) DEFAULT 25.00;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='team_leader_id') THEN
        ALTER TABLE users ADD COLUMN team_leader_id BIGINT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='is_team_leader') THEN
        ALTER TABLE users ADD COLUMN is_team_leader BOOLEAN DEFAULT FALSE;
    END IF;
END $$;

-- Create course_registrations table if not exists
CREATE TABLE IF NOT EXISTS course_registrations (
    id BIGSERIAL PRIMARY KEY,
    telegram_id BIGINT NOT NULL,
    course_id BIGINT NOT NULL REFERENCES courses(id),
    full_name TEXT,
    phone TEXT,
    partner_id BIGINT,
    referral_code TEXT,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add group_link to courses if not exists
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='courses' AND column_name='group_link') THEN
        ALTER TABLE courses ADD COLUMN group_link TEXT DEFAULT '';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='courses' AND column_name='is_active') THEN
        ALTER TABLE courses ADD COLUMN is_active BOOLEAN DEFAULT TRUE;
    END IF;
END $$;

-- Disable RLS
ALTER TABLE users DISABLE ROW LEVEL SECURITY;
ALTER TABLE courses DISABLE ROW LEVEL SECURITY;
ALTER TABLE course_registrations DISABLE ROW LEVEL SECURITY;
ALTER TABLE referrals DISABLE ROW LEVEL SECURITY;
ALTER TABLE earnings DISABLE ROW LEVEL SECURITY;
ALTER TABLE withdrawals DISABLE ROW LEVEL SECURITY;
ALTER TABLE partner_requests DISABLE ROW LEVEL SECURITY;
