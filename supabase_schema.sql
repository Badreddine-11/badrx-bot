-- BadrX Bot Database Schema v2
-- Run this SQL in your Supabase SQL Editor

-- ============================================
-- 0. DELETE OLD TABLES (if they exist)
-- ============================================
DROP TABLE IF EXISTS partner_requests CASCADE;
DROP TABLE IF EXISTS withdrawals CASCADE;
DROP TABLE IF EXISTS earnings CASCADE;
DROP TABLE IF EXISTS course_registrations CASCADE;
DROP TABLE IF EXISTS referrals CASCADE;
DROP TABLE IF EXISTS courses CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- ============================================
-- 1. USERS TABLE
-- ============================================
CREATE TABLE users (
  id BIGSERIAL PRIMARY KEY,
  telegram_id BIGINT UNIQUE NOT NULL,
  username TEXT,
  full_name TEXT,
  role TEXT DEFAULT 'user' CHECK (role IN ('user', 'partner', 'admin')),
  balance DECIMAL(10, 2) DEFAULT 0.00,
  phone TEXT,
  email TEXT,
  ccp TEXT,
  ccp_key TEXT,
  rip TEXT,
  referral_code TEXT UNIQUE,
  referred_by BIGINT,
  -- Partner tier system
  tier TEXT DEFAULT 'bronze' CHECK (tier IN ('bronze', 'advanced', 'elite', 'golden')),
  commission_rate DECIMAL(5, 2) DEFAULT 25.00,
  -- Team system
  team_leader_id BIGINT,
  is_team_leader BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 2. COURSES TABLE
-- ============================================
CREATE TABLE courses (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  price DECIMAL(10, 2) DEFAULT 0.00,
  group_link TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default courses
INSERT INTO courses (name, description, price, group_link, is_active) VALUES
  ('تطوير المواقع والتطبيقات بالذكاء الاصطناعي', 'AI Website & App Development - تعلم بناء مواقع وتطبيقات باستخدام الذكاء الاصطناعي', 5000.00, '', TRUE),
  ('التصميم الجرافيكي وطباعة البلانر', 'Graphic Design & Planner Printing - تعلم التصميم وطباعة المخططات', 0.00, '', FALSE),
  ('طباعة الحرارة', 'Heat Transfer Printing - تعلم تقنيات الطباعة الحرارية', 0.00, '', FALSE);

-- ============================================
-- 3. COURSE REGISTRATIONS TABLE
-- ============================================
CREATE TABLE course_registrations (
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

-- ============================================
-- 4. REFERRALS TABLE
-- ============================================
CREATE TABLE referrals (
  id BIGSERIAL PRIMARY KEY,
  partner_id BIGINT NOT NULL,
  user_id BIGINT NOT NULL,
  course_id BIGINT REFERENCES courses(id),
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'paid')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 5. EARNINGS TABLE
-- ============================================
CREATE TABLE earnings (
  id BIGSERIAL PRIMARY KEY,
  partner_id BIGINT NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  description TEXT,
  referral_id BIGINT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 6. WITHDRAWALS TABLE
-- ============================================
CREATE TABLE withdrawals (
  id BIGSERIAL PRIMARY KEY,
  partner_id BIGINT NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 7. PARTNER REQUESTS TABLE
-- ============================================
CREATE TABLE partner_requests (
  id BIGSERIAL PRIMARY KEY,
  telegram_id BIGINT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  ccp TEXT NOT NULL,
  ccp_key TEXT NOT NULL,
  rip TEXT NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 8. DISABLE ROW LEVEL SECURITY
-- ============================================
ALTER TABLE users DISABLE ROW LEVEL SECURITY;
ALTER TABLE courses DISABLE ROW LEVEL SECURITY;
ALTER TABLE course_registrations DISABLE ROW LEVEL SECURITY;
ALTER TABLE referrals DISABLE ROW LEVEL SECURITY;
ALTER TABLE earnings DISABLE ROW LEVEL SECURITY;
ALTER TABLE withdrawals DISABLE ROW LEVEL SECURITY;
ALTER TABLE partner_requests DISABLE ROW LEVEL SECURITY;
