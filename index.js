require('dotenv').config();
const TelegramBot = require('node-telegram-bot-api');
const fs = require('fs');
const path = require('path');
const db = require('./database');

const { handleStart, ADMIN_USERNAME, PAYMENT_INFO } = require('./commands/start');
const { handlePartnerCommand, handlePartnerStep, isInPartnerFlow, approvePartner, rejectPartner } = require('./commands/partner');
const { handleMyLink, handleStats } = require('./commands/referral');
const { handleEarnings } = require('./commands/earnings');
const { handleWithdraw, handleWithdrawAmount, isInWithdrawFlow, approveWithdrawal, rejectWithdrawal } = require('./commands/withdraw');

const BOT_TOKEN = process.env.BOT_TOKEN;
let ADMIN_CHAT_ID = process.env.ADMIN_CHAT_ID;
const GROUP_CHAT_ID = process.env.GROUP_CHAT_ID;

if (!BOT_TOKEN) { console.error('❌ BOT_TOKEN missing!'); process.exit(1); }

const bot = new TelegramBot(BOT_TOKEN, { polling: true });
console.log('🤖 BadrX Bot is running...');

// Set bot commands menu
bot.setMyCommands([
    { command: 'start', description: 'بدء البوت والقائمة الرئيسية' },
    { command: 'help', description: 'المساعدة' },
    { command: 'courses', description: 'عرض الدورات' },
    { command: 'register', description: 'التسجيل في دورة' },
    { command: 'partner', description: 'الانضمام كشريك' },
    { command: 'mylink', description: 'رابط الإحالة' },
    { command: 'stats', description: 'إحصائياتي' },
    { command: 'earnings', description: 'أرباحي' },
    { command: 'withdraw', description: 'سحب الأرباح' },
    { command: 'balance', description: 'رصيدي' },
    { command: 'socials', description: 'روابط BadrX' },
]);

// States
const priceUpdateStates = new Map();
const courseRegStates = new Map();

function isAdmin(chatId) {
    return ADMIN_CHAT_ID && String(chatId) === String(ADMIN_CHAT_ID);
}

// ============================================
// COMMANDS
// ============================================

bot.onText(/\/start(@\w+)?\s?(.*)$/, async (msg) => {
    try { await handleStart(bot, msg, ADMIN_CHAT_ID); }
    catch (e) { console.error('Error /start:', e.message); }
});

bot.onText(/\/help$/, async (msg) => {
    const user = await db.getUser(msg.from.id);
    let text = '📖 أوامر BadrX Bot:\n\n' +
        '/start — القائمة الرئيسية\n' +
        '/help — المساعدة\n' +
        '/courses — عرض الدورات\n' +
        '/register — التسجيل في دورة\n' +
        '/partner — الانضمام كشريك\n' +
        '/socials — روابط BadrX\n';

    if (user && user.role === 'partner') {
        text += '\n🤝 أوامر الشريك:\n' +
            '/mylink — رابط الإحالة\n' +
            '/stats — إحصائياتي\n' +
            '/earnings — أرباحي\n' +
            '/withdraw — سحب الأرباح\n' +
            '/balance — رصيدي\n' +
            '/referral — إحالاتي\n';
    }
    await bot.sendMessage(msg.chat.id, text);
});

bot.onText(/\/courses$/, async (msg) => {
    try { await handleCourseList(bot, msg.chat.id); }
    catch (e) { console.error('Error /courses:', e.message); }
});

bot.onText(/\/register$/, async (msg) => {
    try { await handleCourseList(bot, msg.chat.id); }
    catch (e) { console.error('Error /register:', e.message); }
});

bot.onText(/\/partner$/, async (msg) => {
    try { await handlePartnerCommand(bot, msg, ADMIN_CHAT_ID); }
    catch (e) { console.error('Error /partner:', e.message); }
});

bot.onText(/\/mylink$/, async (msg) => {
    try { await handleMyLink(bot, msg); }
    catch (e) { console.error('Error /mylink:', e.message); }
});

bot.onText(/\/stats$/, async (msg) => {
    try { await handleStats(bot, msg); }
    catch (e) { console.error('Error /stats:', e.message); }
});

bot.onText(/\/earnings$/, async (msg) => {
    try { await handleEarnings(bot, msg); }
    catch (e) { console.error('Error /earnings:', e.message); }
});

bot.onText(/\/withdraw$/, async (msg) => {
    try { await handleWithdraw(bot, msg, ADMIN_CHAT_ID); }
    catch (e) { console.error('Error /withdraw:', e.message); }
});

bot.onText(/\/balance$/, async (msg) => {
    const user = await db.getUser(msg.from.id);
    if (!user) return bot.sendMessage(msg.chat.id, '❌ أرسل /start أولاً.');
    if (user.role !== 'partner') return bot.sendMessage(msg.chat.id, '⚠️ للشركاء فقط. أرسل /partner للانضمام.');
    await bot.sendMessage(msg.chat.id, `💰 رصيدك الحالي: ${parseFloat(user.balance).toFixed(2)} د.ج`);
});

bot.onText(/\/referral$/, async (msg) => {
    try { await handleStats(bot, msg); }
    catch (e) { console.error('Error /referral:', e.message); }
});

bot.onText(/\/socials$/, async (msg) => {
    try { await sendSocialLinks(bot, msg.chat.id); }
    catch (e) { console.error('Error /socials:', e.message); }
});

bot.onText(/\/menu$/, async (msg) => {
    try { await handleStart(bot, { ...msg, text: '/start' }, ADMIN_CHAT_ID); }
    catch (e) { console.error('Error /menu:', e.message); }
});

bot.onText(/\/myid$/, async (msg) => {
    await bot.sendMessage(msg.chat.id, `🆔 معرّفك: ${msg.chat.id}\nأرسل /setadmin لتسجيل كأدمن.`);
});

bot.onText(/\/setadmin$/, async (msg) => {
    const chatId = msg.chat.id;
    if (ADMIN_CHAT_ID && String(ADMIN_CHAT_ID) !== String(chatId)) {
        return bot.sendMessage(chatId, '❌ يوجد أدمن مسجل بالفعل.');
    }
    ADMIN_CHAT_ID = String(chatId);
    const envPath = path.join(__dirname, '.env');
    let envContent = fs.readFileSync(envPath, 'utf8');
    envContent = envContent.replace(/ADMIN_CHAT_ID=.*/, `ADMIN_CHAT_ID=${chatId}`);
    fs.writeFileSync(envPath, envContent);
    await bot.sendMessage(chatId, `✅ تم تعيينك كأدمن!\n🆔 ID: ${chatId}\nأرسل /admin لعرض اللوحة.`);
});

// ============================================
// ADMIN COMMANDS
// ============================================

bot.onText(/\/admin$/, async (msg) => {
    if (!isAdmin(msg.chat.id)) return bot.sendMessage(msg.chat.id, '❌ مخصص للأدمن.');
    await bot.sendMessage(msg.chat.id,
        '🔧 لوحة تحكم الأدمن:\n\n' +
        '/setprice — تغيير أسعار الدورات\n' +
        '/partners — الشركاء وإحالاتهم\n' +
        '/allreferrals — كل الإحالات بالتفصيل'
    );
});

bot.onText(/\/setprice$/, async (msg) => {
    if (!isAdmin(msg.chat.id)) return bot.sendMessage(msg.chat.id, '❌ مخصص للأدمن.');
    const courses = await db.getCourses();
    if (courses.length === 0) return bot.sendMessage(msg.chat.id, '❌ لا توجد دورات.');
    let text = '📚 الدورات:\n\n';
    const buttons = [];
    for (const c of courses) {
        text += `• ${c.name} — ${parseFloat(c.price).toFixed(2)} د.ج\n`;
        buttons.push([{ text: `✏️ ${c.name}`, callback_data: `setprice_${c.id}` }]);
    }
    await bot.sendMessage(msg.chat.id, text + '\nاختر الدورة:', { reply_markup: { inline_keyboard: buttons } });
});

bot.onText(/\/partners$/, async (msg) => {
    if (!isAdmin(msg.chat.id)) return bot.sendMessage(msg.chat.id, '❌ مخصص للأدمن.');
    const partners = await db.getAllPartners();
    if (partners.length === 0) return bot.sendMessage(msg.chat.id, '📭 لا يوجد شركاء.');
    let text = `🤝 الشركاء (${partners.length}):\n\n`;
    for (const p of partners) {
        const refs = await db.getReferralsByPartner(p.telegram_id);
        const paidCount = refs.filter(r => r.status === 'paid').length;
        const tierInfo = db.getTierInfo(p.tier);
        text += `👤 ${p.full_name || 'بدون اسم'}\n` +
            `   @${p.username || 'N/A'} | ${tierInfo.name}\n` +
            `   💰 ${parseFloat(p.balance).toFixed(2)} د.ج | 👥 ${refs.length} (مدفوعة: ${paidCount})\n` +
            `   📋 كود: ${p.referral_code}\n\n`;
    }
    await bot.sendMessage(msg.chat.id, text);
});

bot.onText(/\/allreferrals$/, async (msg) => {
    if (!isAdmin(msg.chat.id)) return bot.sendMessage(msg.chat.id, '❌ مخصص للأدمن.');
    const partners = await db.getAllPartners();
    if (partners.length === 0) return bot.sendMessage(msg.chat.id, '📭 لا يوجد شركاء.');
    let hasAny = false;
    for (const p of partners) {
        const refs = await db.getReferralsByPartner(p.telegram_id);
        if (refs.length === 0) continue;
        hasAny = true;
        let text = `🤝 إحالات ${p.full_name} (@${p.username})\nكود: ${p.referral_code}\n\n`;
        for (const ref of refs) {
            const refUser = await db.getUser(ref.user_id);
            const icon = ref.status === 'paid' ? '✅' : '⏳';
            const name = refUser ? `${refUser.full_name || '?'} (@${refUser.username || 'N/A'})` : '?';
            text += `${icon} ${name} — ${new Date(ref.created_at).toLocaleDateString('ar-DZ')}\n`;
        }
        await bot.sendMessage(msg.chat.id, text);
    }
    if (!hasAny) await bot.sendMessage(msg.chat.id, '📭 لا توجد إحالات.');
});

// ============================================
// CALLBACK HANDLER
// ============================================

bot.on('callback_query', async (query) => {
    try {
        const chatId = query.message.chat.id;
        const data = query.data;

        // Ignore dummy callbacks
        if (data === 'x') {
            await bot.answerCallbackQuery(query.id);
            return;
        }

        if (data === 'courses' || data === 'register_course') {
            await handleCourseList(bot, chatId);
        } else if (data === 'become_partner') {
            await handlePartnerCommand(bot, { chat: { id: chatId }, from: { id: chatId }, text: '/partner' }, ADMIN_CHAT_ID);
        } else if (data === 'my_link') {
            await handleMyLink(bot, { chat: { id: chatId }, from: { id: chatId } });
        } else if (data === 'my_stats') {
            await handleStats(bot, { chat: { id: chatId }, from: { id: chatId } });
        } else if (data === 'my_earnings') {
            await handleEarnings(bot, { chat: { id: chatId }, from: { id: chatId } });
        } else if (data === 'withdraw') {
            await handleWithdraw(bot, { chat: { id: chatId }, from: { id: chatId } }, ADMIN_CHAT_ID);
        } else if (data === 'social_links') {
            await sendSocialLinks(bot, chatId);
        } else if (data === 'back_to_menu') {
            await handleStart(bot, { chat: { id: chatId }, from: { id: chatId, username: '', first_name: '', last_name: '' }, text: '/start' }, ADMIN_CHAT_ID);
        }

        // Course selection
        else if (data.startsWith('select_course_')) {
            const courseId = parseInt(data.replace('select_course_', ''));
            await startCourseReg(bot, chatId, courseId);
        }

        // Admin: approve/reject course registration
        else if (data.startsWith('approve_reg_')) {
            await approveCourseReg(bot, parseInt(data.replace('approve_reg_', '')), chatId, query.message.message_id);
        } else if (data.startsWith('reject_reg_')) {
            await rejectCourseReg(bot, parseInt(data.replace('reject_reg_', '')), chatId, query.message.message_id);
        }

        // Partner approve/reject
        else if (data.startsWith('approve_partner_')) {
            await approvePartner(bot, parseInt(data.replace('approve_partner_', '')), ADMIN_CHAT_ID);
            try { await bot.editMessageReplyMarkup({ inline_keyboard: [[{ text: '✅ تم القبول', callback_data: 'x' }]] }, { chat_id: chatId, message_id: query.message.message_id }); } catch (e) { }
        } else if (data.startsWith('reject_partner_')) {
            await rejectPartner(bot, parseInt(data.replace('reject_partner_', '')));
            try { await bot.editMessageReplyMarkup({ inline_keyboard: [[{ text: '❌ تم الرفض', callback_data: 'x' }]] }, { chat_id: chatId, message_id: query.message.message_id }); } catch (e) { }
        }

        // Withdrawal approve/reject
        else if (data.startsWith('approve_withdraw_')) {
            const parts = data.replace('approve_withdraw_', '').split('_');
            await approveWithdrawal(bot, parseInt(parts[0]), parseInt(parts[1]));
            try { await bot.editMessageReplyMarkup({ inline_keyboard: [[{ text: '✅ تم', callback_data: 'x' }]] }, { chat_id: chatId, message_id: query.message.message_id }); } catch (e) { }
        } else if (data.startsWith('reject_withdraw_')) {
            const parts = data.replace('reject_withdraw_', '').split('_');
            const ws = await db.getWithdrawalsByPartner(parseInt(parts[1]));
            const w = ws.find(x => x.id === parseInt(parts[0]));
            await rejectWithdrawal(bot, parseInt(parts[0]), parseInt(parts[1]), w ? w.amount : 0);
            try { await bot.editMessageReplyMarkup({ inline_keyboard: [[{ text: '❌ مرفوض', callback_data: 'x' }]] }, { chat_id: chatId, message_id: query.message.message_id }); } catch (e) { }
        }

        // Set price
        else if (data.startsWith('setprice_')) {
            priceUpdateStates.set(chatId, { courseId: parseInt(data.replace('setprice_', '')) });
            await bot.sendMessage(chatId, '💰 أدخل السعر الجديد:');
        }

        await bot.answerCallbackQuery(query.id);
    } catch (e) {
        console.error('Callback error:', e.message);
        try { await bot.answerCallbackQuery(query.id); } catch (_) { }
    }
});

// ============================================
// MESSAGE HANDLER
// ============================================

bot.on('message', async (msg) => {
    try {
        if (msg.text && msg.text.startsWith('/')) return;
        const chatId = msg.chat.id;

        // Price update (admin)
        if (priceUpdateStates.has(chatId) && msg.text) {
            const price = parseFloat(msg.text);
            if (isNaN(price) || price < 0) return bot.sendMessage(chatId, '⚠️ أدخل سعراً صحيحاً.');
            const updated = await db.updateCoursePrice(priceUpdateStates.get(chatId).courseId, price);
            priceUpdateStates.delete(chatId);
            if (updated) await bot.sendMessage(chatId, `✅ تم تحديث السعر إلى ${price.toFixed(2)} د.ج`);
            return;
        }

        // Course registration flow (text + photo)
        if (courseRegStates.has(chatId)) {
            const handled = await handleCourseRegStep(bot, msg, ADMIN_CHAT_ID);
            if (handled) return;
        }

        // Partner flow
        if (isInPartnerFlow(chatId)) {
            const handled = await handlePartnerStep(bot, msg, ADMIN_CHAT_ID);
            if (handled) return;
        }

        // Withdraw flow
        if (isInWithdrawFlow(chatId)) {
            const handled = await handleWithdrawAmount(bot, msg, ADMIN_CHAT_ID);
            if (handled) return;
        }
    } catch (e) {
        console.error('Message error:', e.message);
    }
});

// ============================================
// COURSE FUNCTIONS
// ============================================

async function handleCourseList(bot, chatId) {
    const courses = await db.getCourses();
    if (courses.length === 0) return bot.sendMessage(chatId, '📭 لا توجد دورات.');

    let text = '📚 الدورات المتاحة:\n\n';
    const buttons = [];

    for (const c of courses) {
        if (!c.is_active) {
            text += `📖 ${c.name}\n🔜 قريباً\n\n`;
        } else {
            text += `📖 ${c.name}\n${c.description || ''}\n💰 السعر: ${parseFloat(c.price).toFixed(2)} د.ج\n\n`;
            buttons.push([{ text: `📝 التسجيل — ${c.name}`, callback_data: `select_course_${c.id}` }]);
        }
    }

    text += `\n${PAYMENT_INFO}\n\n📞 للاستفسار: ${ADMIN_USERNAME}`;

    buttons.push([{ text: '🔙 القائمة الرئيسية', callback_data: 'back_to_menu' }]);
    await bot.sendMessage(chatId, text, { reply_markup: { inline_keyboard: buttons } });
}

const REG_STEPS = ['full_name', 'phone', 'receipt'];

async function startCourseReg(bot, chatId, courseId) {
    const course = await db.getCourseById(courseId);
    if (!course) return bot.sendMessage(chatId, '❌ الدورة غير موجودة.');

    courseRegStates.set(chatId, { step: 0, courseId, data: {} });
    await bot.sendMessage(chatId,
        `📝 التسجيل في: ${course.name}\n\n` +
        `💰 السعر: ${parseFloat(course.price).toFixed(2)} د.ج\n\n` +
        `${PAYMENT_INFO}\n\n` +
        `📝 أرسل اسمك الكامل:\n(أو /cancel للإلغاء)`
    );
}

async function handleCourseRegStep(bot, msg, adminChatId) {
    const chatId = msg.chat.id;
    if (!courseRegStates.has(chatId)) return false;

    if (msg.text === '/cancel') {
        courseRegStates.delete(chatId);
        await bot.sendMessage(chatId, '❌ تم إلغاء التسجيل.');
        return true;
    }

    const state = courseRegStates.get(chatId);
    const stepKey = REG_STEPS[state.step];

    if (stepKey === 'full_name') {
        if (!msg.text || msg.text.trim().length < 3) {
            await bot.sendMessage(chatId, '⚠️ أدخل اسماً صحيحاً.');
            return true;
        }
        state.data.full_name = msg.text.trim();
        state.step++;
        await bot.sendMessage(chatId, '📱 أرسل رقم هاتفك:');
        return true;
    }

    if (stepKey === 'phone') {
        if (!msg.text || msg.text.trim().length < 8) {
            await bot.sendMessage(chatId, '⚠️ أدخل رقم هاتف صحيح.');
            return true;
        }
        state.data.phone = msg.text.trim();
        state.step++;
        await bot.sendMessage(chatId, '📸 أرسل صورة وصل الدفع (Receipt):');
        return true;
    }

    if (stepKey === 'receipt') {
        if (!msg.photo && !msg.document) {
            await bot.sendMessage(chatId, '⚠️ أرسل صورة وصل الدفع (كصورة أو ملف).');
            return true;
        }

        let fileId;
        if (msg.photo) {
            fileId = msg.photo[msg.photo.length - 1].file_id;
        } else {
            fileId = msg.document.file_id;
        }
        state.data.receipt_file_id = fileId;

        const telegramId = msg.from.id;
        const user = await db.getUser(telegramId);
        const course = await db.getCourseById(state.courseId);

        const regData = {
            telegram_id: telegramId,
            course_id: state.courseId,
            full_name: state.data.full_name,
            phone: state.data.phone,
        };

        if (user && user.referred_by) {
            const partner = await db.getUser(user.referred_by);
            if (partner && partner.role === 'partner') {
                regData.partner_id = partner.telegram_id;
                regData.referral_code = partner.referral_code;
            }
        }

        const reg = await db.createCourseRegistration(regData);
        courseRegStates.delete(chatId);

        await bot.sendMessage(chatId,
            '✅ تم إرسال طلب التسجيل!\n\n' +
            `📖 الدورة: ${course.name}\n` +
            `👤 الاسم: ${state.data.full_name}\n` +
            `📱 الهاتف: ${state.data.phone}\n\n` +
            `⏳ جاري التحقق من الدفع...\n` +
            `📞 للاستفسار: ${ADMIN_USERNAME}`
        );

        if (adminChatId) {
            let caption = `📚 طلب تسجيل في دورة!\n\n` +
                `👤 الاسم: ${state.data.full_name}\n` +
                `📱 الهاتف: ${state.data.phone}\n` +
                `📱 المعرّف: @${user ? user.username : 'N/A'}\n` +
                `🆔 ID: ${telegramId}\n\n` +
                `📖 الدورة: ${course.name}\n` +
                `💰 السعر: ${parseFloat(course.price).toFixed(2)} د.ج`;

            if (regData.partner_id) {
                const partner = await db.getUser(regData.partner_id);
                caption += `\n\n🔗 عن طريق إحالة:\n` +
                    `🤝 الشريك: ${partner.full_name} (@${partner.username})\n` +
                    `📋 كود الإحالة: ${regData.referral_code}`;
            }

            const replyMarkup = {
                inline_keyboard: [[
                    { text: '✅ قبول (تم الدفع)', callback_data: `approve_reg_${reg.id}` },
                    { text: '❌ رفض', callback_data: `reject_reg_${reg.id}` },
                ]],
            };

            try {
                if (msg.photo) {
                    await bot.sendPhoto(adminChatId, fileId, { caption, reply_markup: replyMarkup });
                } else {
                    await bot.sendDocument(adminChatId, fileId, { caption, reply_markup: replyMarkup });
                }
            } catch (e) {
                console.error('Admin notify error:', e.message);
            }
        }

        return true;
    }

    return false;
}

// ============================================
// COURSE APPROVE / REJECT
// ============================================

async function approveCourseReg(bot, regId, adminChatId, messageId) {
    const reg = await db.getCourseRegistration(regId);
    if (!reg) return;
    await db.updateCourseRegistrationStatus(regId, 'approved');
    const course = await db.getCourseById(reg.course_id);

    if (GROUP_CHAT_ID) {
        try {
            const inviteLink = await bot.createChatInviteLink(GROUP_CHAT_ID, {
                member_limit: 1,
                name: `${reg.full_name}`,
            });
            await bot.sendMessage(reg.telegram_id,
                `🎉 تهانينا! تم قبول تسجيلك في الدورة!\n\n` +
                `📖 الدورة: ${course.name}\n\n` +
                `📲 انضم لمجموعة BadrX:\n${inviteLink.invite_link}\n\n` +
                `🚀 نتمنى لك رحلة تعليمية ممتعة!`
            );
        } catch (e) {
            console.error('Error creating invite:', e.message);
            try {
                await bot.sendMessage(reg.telegram_id,
                    `🎉 تهانينا! تم قبول تسجيلك في الدورة!\n\n` +
                    `📖 الدورة: ${course.name}\n\n` +
                    `🚀 سيتم إضافتك لمجموعة BadrX قريباً!`
                );
            } catch (e2) { }
        }
    } else {
        try {
            await bot.sendMessage(reg.telegram_id,
                `🎉 تهانينا! تم قبول تسجيلك في الدورة!\n\n` +
                `📖 الدورة: ${course.name}\n\n` +
                `🚀 نتمنى لك رحلة تعليمية ممتعة!`
            );
        } catch (e) { }
    }

    // Partner commission
    if (reg.partner_id) {
        const partner = await db.getUser(reg.partner_id);
        if (partner) {
            const referral = await db.createReferral(partner.telegram_id, reg.telegram_id, reg.course_id);
            if (referral) await db.updateReferralStatus(referral.id, 'paid');

            const coursePrice = parseFloat(course.price);
            const commRate = parseFloat(partner.commission_rate) / 100;
            const commission = coursePrice * commRate;

            await db.createEarning(partner.telegram_id, commission,
                `عمولة ${reg.full_name} — ${course.name}`, referral ? referral.id : null);

            const newBalance = parseFloat(partner.balance) + commission;
            await db.updateUser(partner.telegram_id, { balance: newBalance });

            const paidCount = await db.getPaidReferralsCount(partner.telegram_id);
            const newTier = db.calculateTier(paidCount);
            if (newTier !== partner.tier) {
                const nti = db.getTierInfo(newTier);
                await db.updateUser(partner.telegram_id, { tier: newTier, commission_rate: nti.commission });
                try {
                    await bot.sendMessage(partner.telegram_id,
                        `🎊 تهانينا! تمت ترقيتك!\n\n${nti.name}\n💎 العمولة الجديدة: ${nti.commission}%\n👥 الإحالات المدفوعة: ${paidCount}\n\nاستمر! 🚀`
                    );
                } catch (e) { }
            }

            try {
                await bot.sendMessage(partner.telegram_id,
                    `💰 عمولة جديدة!\n\n` +
                    `👤 المسجل: ${reg.full_name}\n📖 ${course.name}\n` +
                    `💰 العمولة: ${commission.toFixed(2)} د.ج (${partner.commission_rate}%)\n` +
                    `💳 رصيدك: ${newBalance.toFixed(2)} د.ج`
                );
            } catch (e) { }

            if (partner.team_leader_id) {
                const leader = await db.getUser(partner.team_leader_id);
                if (leader) {
                    const bonus = coursePrice * 0.05;
                    await db.createEarning(leader.telegram_id, bonus, `عمولة فريق — ${partner.full_name}`, null);
                    const lb = parseFloat(leader.balance) + bonus;
                    await db.updateUser(leader.telegram_id, { balance: lb });
                    try {
                        await bot.sendMessage(leader.telegram_id,
                            `👥 عمولة فريق!\n${partner.full_name} سجّل مستخدماً.\n💰 ${bonus.toFixed(2)} د.ج (5%)\n💳 رصيدك: ${lb.toFixed(2)} د.ج`
                        );
                    } catch (e) { }
                }
            }
        }
    }

    try {
        await bot.editMessageReplyMarkup({ inline_keyboard: [[{ text: '✅ مقبول', callback_data: 'x' }]] },
            { chat_id: adminChatId, message_id: messageId });
    } catch (e) { }
}

async function rejectCourseReg(bot, regId, adminChatId, messageId) {
    const reg = await db.getCourseRegistration(regId);
    if (!reg) return;
    await db.updateCourseRegistrationStatus(regId, 'rejected');
    try {
        await bot.sendMessage(reg.telegram_id,
            `❌ عذراً، تم رفض طلب التسجيل.\n\n` +
            `يرجى التحقق من أنك قمت بالدفع.\n` +
            `📞 للاستفسار: ${ADMIN_USERNAME}\n\n` +
            `يمكنك إعادة التسجيل: /register`
        );
    } catch (e) { }

    try {
        await bot.editMessageReplyMarkup({ inline_keyboard: [[{ text: '❌ مرفوض', callback_data: 'x' }]] },
            { chat_id: adminChatId, message_id: messageId });
    } catch (e) { }
}

// ============================================
// SOCIAL LINKS
// ============================================

async function sendSocialLinks(bot, chatId) {
    await bot.sendMessage(chatId,
        '🌐 روابط BadrX\n\n' +
        '📘 فيسبوك:\nhttps://www.facebook.com/badrx11\n\n' +
        '📸 إنستغرام:\nhttps://www.instagram.com/badrx_ai\n\n' +
        '🎵 تيك توك:\nhttps://tiktok.com/@badrx_ai\n\n' +
        '💬 قناة تيليغرام:\nhttps://t.me/badrx_ai\n\n' +
        `📞 للاستفسار: ${ADMIN_USERNAME}`,
        {
            disable_web_page_preview: true,
            reply_markup: { inline_keyboard: [[{ text: '🔙 القائمة الرئيسية', callback_data: 'back_to_menu' }]] },
        }
    );
}

// ============================================
// ERROR HANDLING
// ============================================

bot.on('polling_error', (e) => console.error('Polling error:', e.message));
process.on('unhandledRejection', (r) => console.error('Unhandled:', r));

console.log('✅ BadrX Bot v3 started!');
