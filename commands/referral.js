const db = require('../database');

async function handleMyLink(bot, msg) {
    const chatId = msg.chat.id;
    const telegramId = msg.from ? msg.from.id : chatId;

    const user = await db.getUser(telegramId);
    if (!user) return bot.sendMessage(chatId, '❌ يرجى استخدام /start أولاً.');
    if (user.role !== 'partner') {
        return bot.sendMessage(chatId, '⚠️ هذه الميزة للشركاء فقط.\nأرسل /partner للانضمام.');
    }

    const tierInfo = db.getTierInfo(user.tier);
    const refLink = `https://t.me/BadrX_bot?start=${user.referral_code}`;

    await bot.sendMessage(chatId,
        `🔗 رابط الإحالة الخاص بك:\n\n` +
        `${refLink}\n\n` +
        `📋 كود الإحالة: ${user.referral_code}\n` +
        `${tierInfo.name} — عمولة: ${user.commission_rate}%\n\n` +
        `شارك هذا الرابط واحصل على عمولة عن كل مسجل يدفع! 💰`
    );
}

async function handleStats(bot, msg) {
    const chatId = msg.chat.id;
    const telegramId = msg.from ? msg.from.id : chatId;

    const user = await db.getUser(telegramId);
    if (!user) return bot.sendMessage(chatId, '❌ يرجى استخدام /start أولاً.');
    if (user.role !== 'partner') {
        return bot.sendMessage(chatId, '⚠️ هذه الميزة للشركاء فقط.\nأرسل /partner للانضمام.');
    }

    const referrals = await db.getReferralsByPartner(telegramId);
    const totalReferrals = referrals.length;
    const pendingReferrals = referrals.filter(r => r.status === 'pending').length;
    const paidReferrals = referrals.filter(r => r.status === 'paid').length;

    const tierInfo = db.getTierInfo(user.tier);
    const nextTiers = {
        bronze: { next: 'advanced', need: 10 },
        advanced: { next: 'elite', need: 25 },
        elite: { next: 'golden', need: 50 },
        golden: null,
    };

    let tierProgress = '';
    const nt = nextTiers[user.tier];
    if (nt) {
        const remaining = nt.need - paidReferrals;
        const nextInfo = db.getTierInfo(nt.next);
        tierProgress = `\n\n📈 الترقية القادمة: ${nextInfo.name}\n` +
            `تحتاج ${remaining > 0 ? remaining : 0} تسجيل مدفوع إضافي`;
    } else {
        tierProgress = '\n\n🏆 أنت في أعلى مستوى!';
    }

    let refList = '';
    if (referrals.length > 0) {
        refList = '\n\n📋 المسجلين عبر رابطك:\n';
        for (const ref of referrals.slice(0, 20)) {
            const refUser = await db.getUser(ref.user_id);
            const icon = ref.status === 'paid' ? '✅' : '⏳';
            const name = refUser ? (refUser.full_name || refUser.username || 'غير معروف') : 'غير معروف';
            const date = new Date(ref.created_at).toLocaleDateString('ar-DZ');
            refList += `${icon} ${name} — ${date}\n`;
        }
        if (referrals.length > 20) refList += `\n... و ${referrals.length - 20} آخرين`;
    }

    await bot.sendMessage(chatId,
        `📊 إحصائياتك:\n\n` +
        `${tierInfo.name}\n` +
        `💎 نسبة العمولة: ${user.commission_rate}%\n\n` +
        `👥 إجمالي الإحالات: ${totalReferrals}\n` +
        `⏳ قيد الانتظار: ${pendingReferrals}\n` +
        `✅ مدفوعة: ${paidReferrals}\n\n` +
        `💰 الرصيد الحالي: ${parseFloat(user.balance).toFixed(2)} د.ج` +
        tierProgress +
        refList
    );
}

module.exports = { handleMyLink, handleStats };
