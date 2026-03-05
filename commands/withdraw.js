const db = require('../database');

const withdrawStates = new Map();

async function handleWithdraw(bot, msg, adminChatId) {
    const chatId = msg.chat.id;
    const telegramId = msg.from ? msg.from.id : chatId;

    const user = await db.getUser(telegramId);
    if (!user) return bot.sendMessage(chatId, '❌ يرجى استخدام /start أولاً.');
    if (user.role !== 'partner') {
        return bot.sendMessage(chatId, '⚠️ هذه الميزة للشركاء فقط.\nأرسل /partner للانضمام.');
    }

    const balance = parseFloat(user.balance);
    if (balance <= 0) {
        return bot.sendMessage(chatId, '❌ رصيدك 0. لا يمكنك سحب أرباح.');
    }

    withdrawStates.set(chatId, { telegramId });
    await bot.sendMessage(chatId,
        `💳 سحب الأرباح\n\n` +
        `💰 رصيدك: ${balance.toFixed(2)} د.ج\n\n` +
        `أدخل المبلغ الذي تريد سحبه:\n(أو /cancel للإلغاء)`
    );
}

function isInWithdrawFlow(chatId) {
    return withdrawStates.has(chatId);
}

async function handleWithdrawAmount(bot, msg, adminChatId) {
    const chatId = msg.chat.id;
    if (!withdrawStates.has(chatId)) return false;

    if (msg.text === '/cancel') {
        withdrawStates.delete(chatId);
        await bot.sendMessage(chatId, '❌ تم إلغاء طلب السحب.');
        return true;
    }

    const amount = parseFloat(msg.text);
    if (isNaN(amount) || amount <= 0) {
        await bot.sendMessage(chatId, '⚠️ أدخل مبلغاً صحيحاً أكبر من 0.');
        return true;
    }

    const state = withdrawStates.get(chatId);
    const user = await db.getUser(state.telegramId);
    const balance = parseFloat(user.balance);

    if (amount > balance) {
        await bot.sendMessage(chatId,
            `⚠️ المبلغ (${amount.toFixed(2)} د.ج) أكبر من رصيدك (${balance.toFixed(2)} د.ج).\nأدخل مبلغاً آخر أو /cancel`
        );
        return true;
    }

    const withdrawal = await db.createWithdrawal(state.telegramId, amount);
    withdrawStates.delete(chatId);
    await db.updateUser(state.telegramId, { balance: balance - amount });

    await bot.sendMessage(chatId,
        `✅ تم إرسال طلب السحب!\n\n` +
        `💰 المبلغ: ${amount.toFixed(2)} د.ج\n` +
        `⏳ الحالة: قيد المراجعة\n\nسيتم معالجة طلبك في أقرب وقت.`
    );

    if (adminChatId) {
        try {
            await bot.sendMessage(adminChatId,
                `💳 طلب سحب جديد!\n\n` +
                `👤 الشريك: ${user.full_name} (@${user.username})\n` +
                `💰 المبلغ: ${amount.toFixed(2)} د.ج\n` +
                `🏦 CCP: ${user.ccp || 'غير محدد'}\n` +
                `🔑 مفتاح CCP: ${user.ccp_key || 'غير محدد'}\n` +
                `🏧 RIP: ${user.rip || 'غير محدد'}\n` +
                `🆔 ID: ${state.telegramId}`,
                {
                    reply_markup: {
                        inline_keyboard: [
                            [
                                { text: '✅ تأكيد الدفع', callback_data: `approve_withdraw_${withdrawal.id}_${state.telegramId}` },
                                { text: '❌ رفض', callback_data: `reject_withdraw_${withdrawal.id}_${state.telegramId}` },
                            ],
                        ],
                    },
                }
            );
        } catch (e) {
            console.error('Error notifying admin:', e.message);
        }
    }

    return true;
}

async function approveWithdrawal(bot, withdrawalId, partnerId) {
    await db.updateWithdrawalStatus(withdrawalId, 'approved');
    try {
        await bot.sendMessage(partnerId, '✅ تم تأكيد عملية السحب!\n💰 تم تحويل المبلغ إلى حسابك.');
    } catch (e) { }
}

async function rejectWithdrawal(bot, withdrawalId, partnerId, amount) {
    await db.updateWithdrawalStatus(withdrawalId, 'rejected');
    const user = await db.getUser(parseInt(partnerId));
    if (user) {
        await db.updateUser(parseInt(partnerId), { balance: parseFloat(user.balance) + parseFloat(amount) });
    }
    try {
        await bot.sendMessage(partnerId, '❌ تم رفض طلب السحب.\nتم إعادة المبلغ إلى رصيدك.');
    } catch (e) { }
}

module.exports = { handleWithdraw, handleWithdrawAmount, isInWithdrawFlow, approveWithdrawal, rejectWithdrawal };
