const db = require('../database');

const ADMIN_USERNAME = '@Badreddine_11';

const PAYMENT_INFO =
    '💳 طرق الدفع:\n' +
    '━━━━━━━━━━━━━━━\n' +
    '🏧 BaridiMob:\n00799999002342422360\n\n' +
    '🏦 CCP:\n0023424223\n🔑 المفتاح (Clé): 60\n\n' +
    '👤 الاسم: Abdelali Badreddine\n' +
    '━━━━━━━━━━━━━━━';

function generateRefCode(telegramId) {
    return `BX${telegramId.toString(36).toUpperCase()}`;
}

async function handleStart(bot, msg, adminChatId) {
    const chatId = msg.chat.id;
    const telegramId = msg.from.id;
    const username = msg.from.username || '';
    const fullName = `${msg.from.first_name || ''} ${msg.from.last_name || ''}`.trim();

    let user = await db.getUser(telegramId);
    const startPayload = msg.text.split(' ')[1];

    if (!user) {
        const refCode = generateRefCode(telegramId);
        const userData = {
            telegram_id: telegramId,
            username,
            full_name: fullName,
            role: 'user',
            balance: 0,
            referral_code: refCode,
        };

        if (startPayload) {
            const partner = await db.getUserByRefCode(startPayload);
            if (partner && partner.telegram_id !== telegramId) {
                userData.referred_by = partner.telegram_id;
            }
        }

        user = await db.createUser(userData);

        if (adminChatId) {
            let adminMsg = '👋 مستخدم جديد انضم!\n\n' +
                `👤 الاسم: ${fullName}\n` +
                `📱 المعرّف: @${username}\n` +
                `🆔 ID: ${telegramId}`;

            if (userData.referred_by) {
                const partner = await db.getUser(userData.referred_by);
                if (partner) {
                    adminMsg += `\n\n🔗 عن طريق إحالة:\n` +
                        `🤝 الشريك: ${partner.full_name} (@${partner.username})\n` +
                        `📋 كود الإحالة: ${startPayload}`;
                }
            }

            try {
                await bot.sendMessage(adminChatId, adminMsg);
            } catch (e) {
                console.error('Error notifying admin:', e.message);
            }
        }
    }

    const welcomeMessage =
        `🎯 مرحباً بك في BadrX Bot!\n\n` +
        `أهلاً ${fullName} 👋\n\n` +
        `🚀 BadrX هي منصة تعليمية متكاملة تقدم لك:\n\n` +
        `📚 الدورات المتاحة:\n` +
        `• 🤖 دورة تطوير المواقع والتطبيقات باستخدام أدوات الذكاء الاصطناعي\n` +
        `• 🎨 دورة تعلم التصميم وطباعة المنتجات الورقية وصناعة البلانر (قريباً)\n` +
        `• 🔥 دورة تعلم الطباعة الحرارة بجميع أنواعها (قريباً)\n\n` +
        `💰 نظام الشراكة:\n` +
        `انضم كشريك لـ BadrX واحصل على عمولة عن كل إحالة!\n\n` +
        `📞 للاستفسار تواصل مع: ${ADMIN_USERNAME}\n\n` +
        `⬇️ اختر من القائمة أدناه:`;

    const keyboard = [
        [{ text: '📚 الدورات', callback_data: 'courses' }],
        [{ text: '📝 التسجيل في دورة', callback_data: 'register_course' }],
        [{ text: '🤝 أصبح شريكاً', callback_data: 'become_partner' }],
        [{ text: '🌐 روابط BadrX', callback_data: 'social_links' }],
    ];

    if (user && user.role === 'partner') {
        keyboard.push([{ text: '🔗 رابط الإحالة', callback_data: 'my_link' }]);
        keyboard.push([{ text: '📊 إحصائياتي', callback_data: 'my_stats' }]);
        keyboard.push([{ text: '💰 أرباحي', callback_data: 'my_earnings' }]);
        keyboard.push([{ text: '💳 سحب الأرباح', callback_data: 'withdraw' }]);
    }

    await bot.sendMessage(chatId, welcomeMessage, {
        reply_markup: { inline_keyboard: keyboard },
    });
}

module.exports = { handleStart, ADMIN_USERNAME, PAYMENT_INFO };
