const db = require('../database');

async function handleEarnings(bot, msg) {
    const chatId = msg.chat.id;
    const telegramId = msg.from ? msg.from.id : chatId;

    const user = await db.getUser(telegramId);
    if (!user) return bot.sendMessage(chatId, '❌ يرجى استخدام /start أولاً.');
    if (user.role !== 'partner') {
        return bot.sendMessage(chatId, '⚠️ هذه الميزة للشركاء فقط.\nأرسل /partner للانضمام.');
    }

    const earnings = await db.getEarningsByPartner(telegramId);
    const totalEarnings = earnings.reduce((sum, e) => sum + parseFloat(e.amount), 0);
    const tierInfo = db.getTierInfo(user.tier);

    let text = `💰 سجل الأرباح:\n\n`;
    text += `${tierInfo.name}\n`;
    text += `💎 نسبة العمولة: ${user.commission_rate}%\n\n`;
    text += `📊 إجمالي الأرباح: ${totalEarnings.toFixed(2)} د.ج\n`;
    text += `💳 الرصيد الحالي: ${parseFloat(user.balance).toFixed(2)} د.ج\n\n`;

    text += `📈 نظام الترقيات:\n`;
    text += `• 🥉 برونزي: 0-9 إحالات — 25%\n`;
    text += `• 🥈 فضي: 10-24 إحالة — 50%\n`;
    text += `• 🥇 ذهبي: 25-49 إحالة — 75%\n`;
    text += `• 👑 ماسي: 50+ إحالة — 100%\n\n`;

    if (earnings.length > 0) {
        text += `📋 آخر العمليات:\n`;
        for (const e of earnings.slice(0, 10)) {
            const date = new Date(e.created_at).toLocaleDateString('ar-DZ');
            text += `• ${e.description || 'عمولة'} — ${parseFloat(e.amount).toFixed(2)} د.ج (${date})\n`;
        }
    } else {
        text += '📭 لا توجد أرباح حتى الآن.\nشارك رابط الإحالة لتبدأ بكسب العمولة!';
    }

    await bot.sendMessage(chatId, text);
}

module.exports = { handleEarnings };
