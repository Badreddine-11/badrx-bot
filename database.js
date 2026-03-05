const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY
);

// ============================================
// TIER SYSTEM
// ============================================
const TIERS = {
  bronze: { name: '🥉 شريك برونزي', minReferrals: 0, commission: 25 },
  advanced: { name: '🥈 شريك فضي', minReferrals: 10, commission: 50 },
  elite: { name: '🥇 شريك ذهبي', minReferrals: 25, commission: 75 },
  golden: { name: '👑 شريك ماسي', minReferrals: 50, commission: 100 },
};

function calculateTier(paidReferralsCount) {
  if (paidReferralsCount >= 50) return 'golden';
  if (paidReferralsCount >= 25) return 'elite';
  if (paidReferralsCount >= 10) return 'advanced';
  return 'bronze';
}

function getTierInfo(tier) {
  return TIERS[tier] || TIERS.bronze;
}

// ============================================
// USER FUNCTIONS
// ============================================

async function getUser(telegramId) {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('telegram_id', telegramId)
    .single();
  if (error && error.code !== 'PGRST116') console.error('getUser error:', error.message);
  return data;
}

async function createUser(userData) {
  const { data, error } = await supabase
    .from('users')
    .insert(userData)
    .select()
    .single();
  if (error) console.error('createUser error:', error.message);
  return data;
}

async function updateUser(telegramId, updates) {
  const { data, error } = await supabase
    .from('users')
    .update(updates)
    .eq('telegram_id', telegramId)
    .select()
    .single();
  if (error) console.error('updateUser error:', error.message);
  return data;
}

async function getAllPartners() {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('role', 'partner');
  if (error) console.error('getAllPartners error:', error.message);
  return data || [];
}

async function getUserByRefCode(refCode) {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('referral_code', refCode)
    .single();
  if (error && error.code !== 'PGRST116') console.error('getUserByRefCode error:', error.message);
  return data;
}

// ============================================
// COURSE FUNCTIONS
// ============================================

async function getCourses() {
  const { data, error } = await supabase
    .from('courses')
    .select('*')
    .order('id');
  if (error) console.error('getCourses error:', error.message);
  return data || [];
}

async function getCourseById(courseId) {
  const { data, error } = await supabase
    .from('courses')
    .select('*')
    .eq('id', courseId)
    .single();
  if (error) console.error('getCourseById error:', error.message);
  return data;
}

async function updateCoursePrice(courseId, price) {
  const { data, error } = await supabase
    .from('courses')
    .update({ price })
    .eq('id', courseId)
    .select()
    .single();
  if (error) console.error('updateCoursePrice error:', error.message);
  return data;
}

// ============================================
// COURSE REGISTRATION FUNCTIONS
// ============================================

async function createCourseRegistration(regData) {
  const { data, error } = await supabase
    .from('course_registrations')
    .insert(regData)
    .select()
    .single();
  if (error) console.error('createCourseRegistration error:', error.message);
  return data;
}

async function getCourseRegistration(regId) {
  const { data, error } = await supabase
    .from('course_registrations')
    .select('*')
    .eq('id', regId)
    .single();
  if (error) console.error('getCourseRegistration error:', error.message);
  return data;
}

async function updateCourseRegistrationStatus(regId, status) {
  const { data, error } = await supabase
    .from('course_registrations')
    .update({ status })
    .eq('id', regId)
    .select()
    .single();
  if (error) console.error('updateCourseRegistrationStatus error:', error.message);
  return data;
}

// ============================================
// REFERRAL FUNCTIONS
// ============================================

async function createReferral(partnerId, userId, courseId) {
  const { data, error } = await supabase
    .from('referrals')
    .insert({ partner_id: partnerId, user_id: userId, course_id: courseId })
    .select()
    .single();
  if (error) console.error('createReferral error:', error.message);
  return data;
}

async function getReferralsByPartner(partnerId) {
  const { data, error } = await supabase
    .from('referrals')
    .select('*')
    .eq('partner_id', partnerId)
    .order('created_at', { ascending: false });
  if (error) console.error('getReferralsByPartner error:', error.message);
  return data || [];
}

async function getPaidReferralsCount(partnerId) {
  const { data, error } = await supabase
    .from('referrals')
    .select('id')
    .eq('partner_id', partnerId)
    .eq('status', 'paid');
  if (error) console.error('getPaidReferralsCount error:', error.message);
  return data ? data.length : 0;
}

async function updateReferralStatus(referralId, status) {
  const { data, error } = await supabase
    .from('referrals')
    .update({ status })
    .eq('id', referralId)
    .select()
    .single();
  if (error) console.error('updateReferralStatus error:', error.message);
  return data;
}

async function getReferralByUserAndPartner(partnerId, userId) {
  const { data, error } = await supabase
    .from('referrals')
    .select('*')
    .eq('partner_id', partnerId)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1);
  if (error) console.error('getReferralByUserAndPartner error:', error.message);
  return data && data.length > 0 ? data[0] : null;
}

// ============================================
// EARNINGS FUNCTIONS
// ============================================

async function createEarning(partnerId, amount, description, referralId) {
  const { data, error } = await supabase
    .from('earnings')
    .insert({ partner_id: partnerId, amount, description, referral_id: referralId })
    .select()
    .single();
  if (error) console.error('createEarning error:', error.message);
  return data;
}

async function getEarningsByPartner(partnerId) {
  const { data, error } = await supabase
    .from('earnings')
    .select('*')
    .eq('partner_id', partnerId)
    .order('created_at', { ascending: false });
  if (error) console.error('getEarningsByPartner error:', error.message);
  return data || [];
}

// ============================================
// WITHDRAWAL FUNCTIONS
// ============================================

async function createWithdrawal(partnerId, amount) {
  const { data, error } = await supabase
    .from('withdrawals')
    .insert({ partner_id: partnerId, amount })
    .select()
    .single();
  if (error) console.error('createWithdrawal error:', error.message);
  return data;
}

async function getWithdrawalsByPartner(partnerId) {
  const { data, error } = await supabase
    .from('withdrawals')
    .select('*')
    .eq('partner_id', partnerId)
    .order('created_at', { ascending: false });
  if (error) console.error('getWithdrawalsByPartner error:', error.message);
  return data || [];
}

async function updateWithdrawalStatus(withdrawalId, status) {
  const { data, error } = await supabase
    .from('withdrawals')
    .update({ status })
    .eq('id', withdrawalId)
    .select()
    .single();
  if (error) console.error('updateWithdrawalStatus error:', error.message);
  return data;
}

// ============================================
// PARTNER REQUEST FUNCTIONS
// ============================================

async function createPartnerRequest(requestData) {
  const { data, error } = await supabase
    .from('partner_requests')
    .insert(requestData)
    .select()
    .single();
  if (error) console.error('createPartnerRequest error:', error.message);
  return data;
}

async function updatePartnerRequestStatus(requestId, status) {
  const { data, error } = await supabase
    .from('partner_requests')
    .update({ status })
    .eq('id', requestId)
    .select()
    .single();
  if (error) console.error('updatePartnerRequestStatus error:', error.message);
  return data;
}

async function getPartnerRequest(telegramId) {
  const { data, error } = await supabase
    .from('partner_requests')
    .select('*')
    .eq('telegram_id', telegramId)
    .order('created_at', { ascending: false })
    .limit(1);
  if (error) console.error('getPartnerRequest error:', error.message);
  return data && data.length > 0 ? data[0] : null;
}

// ============================================
// TEAM FUNCTIONS
// ============================================

async function getTeamMembers(leaderId) {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('team_leader_id', leaderId)
    .eq('role', 'partner');
  if (error) console.error('getTeamMembers error:', error.message);
  return data || [];
}

module.exports = {
  supabase,
  TIERS,
  calculateTier,
  getTierInfo,
  getUser,
  createUser,
  updateUser,
  getAllPartners,
  getUserByRefCode,
  getCourses,
  getCourseById,
  updateCoursePrice,
  createCourseRegistration,
  getCourseRegistration,
  updateCourseRegistrationStatus,
  createReferral,
  getReferralsByPartner,
  getPaidReferralsCount,
  updateReferralStatus,
  getReferralByUserAndPartner,
  createEarning,
  getEarningsByPartner,
  createWithdrawal,
  getWithdrawalsByPartner,
  updateWithdrawalStatus,
  createPartnerRequest,
  updatePartnerRequestStatus,
  getPartnerRequest,
  getTeamMembers,
};
