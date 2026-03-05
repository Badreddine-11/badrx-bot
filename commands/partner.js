const db = require('../database');

const partnerStates = new Map();

const STEPS = ['full_name', 'phone', 'email', 'ccp', 'ccp_key', 'rip'];
const STEP_PROMPTS = {
    full_name: '📝 أدخل اسمك الكامل (يجب أن يكون مطابقاً لاسم الهوية):',
    phone: '📱 أدخل رقم هاتفك:',
    email: '📧 أدخل بريدك الإلكتروني:',
    ccp: '🏦 أدخل رقم CCP (10 أرقام):\nمثال: 00xxxxxxxx',
    ccp_key: '🔑 أدخل مفتاح CCP (رقمين فقط):\nمثال: 42',
    rip: '🏧 أدخل رقم RIP (20 رقماً):\nمثال: 0079999900xxxxxxxxxx',
};

function startPartnerApplication(chatId) {
    partnerStates.set(chatId, { step: 0, data: {} });
}

function isInPartnerFlow(chatId) {
    return partnerStates.has(chatId);
}

async function handlePartnerCommand(bot, msg, adminChatId) {
    const chatId = msg.chat.id;
    const telegramId = msg.from.id;

    const user = await db.getUser(telegramId);
    if (!user) {
        return bot.sendMessage(chatId, '❌ يرجى استخدام /start أولاً للتسجيل.');
    }

    if (user.role === 'partner') {
        return bot.sendMessage(chatId,
            '✅ أنت بالفعل شريك في BadrX!\n\n' +
            'الأوامر المتاحة لك:\n' +
            '/mylink — رابط الإحالة\n' +
            '/stats — إحصائياتي\n' +
            '/earnings — أرباحي\n' +
            '/withdraw — سحب الأرباح'
        );
    }

    const existingRequest = await db.getPartnerRequest(telegramId);
    if (existingRequest && existingRequest.status === 'pending') {
        return bot.sendMessage(chatId, '⏳ لديك طلب شراكة قيد المراجعة. يرجى الانتظار.');
    }

    startPartnerApplication(chatId);
    await bot.sendMessage(chatId,
        '🤝 طلب الانضمام كشريك في BadrX\n\n' +
        'سيتم طلب بعض المعلومات منك.\n' +
        'يمكنك إلغاء الطلب في أي وقت بإرسال /cancel\n\n' +
        STEP_PROMPTS.full_name
    );
}

async function handlePartnerStep(bot, msg, adminChatId) {
    const chatId = msg.chat.id;
    const telegramId = msg.from.id;
    const text = msg.text;

    if (!partnerStates.has(chatId)) return false;

    if (text === '/cancel') {
        partnerStates.delete(chatId);
        await bot.sendMessage(chatId, '❌ تم إلغاء طلب الشراكة.');
        return true;
    }

    const state = partnerStates.get(chatId);
    const currentStepKey = STEPS[state.step];

    if (!text || text.trim().length === 0) {
        await bot.sendMessage(chatId, '⚠️ يرجى إدخال قيمة صحيحة.');
        return true;
    }

    const value = text.trim();

    // Validation
    if (currentStepKey === 'email' && !value.includes('@')) {
        await bot.sendMessage(chatId, '⚠️ يرجى إدخال بريد إلكتروني صحيح.');
        return true;
    }

    if (currentStepKey === 'ccp') {
        const digits = value.replace(/\s/g, '');
        if (!/^\d{10}$/.test(digits)) {
            await bot.sendMessage(chatId, '⚠️ رقم CCP يجب أن يتكون من 10 أرقام.\nمثال: 00xxxxxxxx');
            return true;
        }
    }

    if (currentStepKey === 'ccp_key') {
        const digits = value.replace(/\s/g, '');
        if (!/^\d{2}$/.test(digits)) {
            await bot.sendMessage(chatId, '⚠️ مفتاح CCP يتكون من رقمين فقط.\nمثال: 42');
            return true;
        }
    }

    if (currentStepKey === 'rip') {
        const digits = value.replace(/\s/g, '');
        if (!/^\d{20}$/.test(digits)) {
            await bot.sendMessage(chatId, '⚠️ رقم RIP يجب أن يتكون من 20 رقماً.\nمثال: 0079999900xxxxxxxxxx');
            return true;
        }
    }

    state.data[currentStepKey] = value;
    state.step++;

    if (state.step >= STEPS.length) {
        const requestData = {
            telegram_id: telegramId,
            full_name: state.data.full_name,
            phone: state.data.phone,
            email: state.data.email,
            ccp: state.data.ccp,
            ccp_key: state.data.ccp_key,
            rip: state.data.rip,
        };

        await db.createPartnerRequest(requestData);
        partnerStates.delete(chatId);

        await bot.sendMessage(chatId,
            '✅ تم إرسال طلب الشراكة بنجاح!\n\n' +
            '📋 ملخص الطلب:\n' +
            `• الاسم: ${state.data.full_name}\n` +
            `• الهاتف: ${state.data.phone}\n` +
            `• البريد: ${state.data.email}\n` +
            `• CCP: ${state.data.ccp}\n` +
            `• مفتاح CCP: ${state.data.ccp_key}\n` +
            `• RIP: ${state.data.rip}\n\n` +
            '⏳ سيتم مراجعة طلبك من قبل الإدارة.'
        );

        if (adminChatId) {
            try {
                await bot.sendMessage(adminChatId,
                    '🤝 طلب شراكة جديد!\n\n' +
                    `👤 الاسم: ${state.data.full_name}\n` +
                    `📱 الهاتف: ${state.data.phone}\n` +
                    `📧 البريد: ${state.data.email}\n` +
                    `🏦 CCP: ${state.data.ccp}\n` +
                    `🔑 مفتاح CCP: ${state.data.ccp_key}\n` +
                    `🏧 RIP: ${state.data.rip}\n` +
                    `🆔 Telegram ID: ${telegramId}`,
                    {
                        reply_markup: {
                            inline_keyboard: [
                                [
                                    { text: '✅ قبول', callback_data: `approve_partner_${telegramId}` },
                                    { text: '❌ رفض', callback_data: `reject_partner_${telegramId}` },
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

    const nextStepKey = STEPS[state.step];
    await bot.sendMessage(chatId, STEP_PROMPTS[nextStepKey]);
    return true;
}

async function approvePartner(bot, telegramId, adminChatId) {
    await db.updateUser(telegramId, { role: 'partner' });

    const request = await db.getPartnerRequest(telegramId);
    if (request) {
        await db.updatePartnerRequestStatus(request.id, 'approved');
        await db.updateUser(telegramId, {
            role: 'partner',
            phone: request.phone,
            email: request.email,
            ccp: request.ccp,
            ccp_key: request.ccp_key,
            rip: request.rip,
        });
    }

    try {
        await bot.sendMessage(telegramId,
            '🎉 تهانينا! تم قبول طلب الشراكة!\n\n' +
            'أنت الآن شريك في BadrX! 🤝\n\n' +
            'الأوامر المتاحة لك الآن:\n' +
            '/mylink — رابط الإحالة الخاص بك\n' +
            '/stats — إحصائياتك\n' +
            '/earnings — أرباحك\n' +
            '/withdraw — سحب الأرباح'
        );
    } catch (e) {
        console.error('Error notifying partner:', e.message);
    }
}

async function rejectPartner(bot, telegramId) {
    const request = await db.getPartnerRequest(telegramId);
    if (request) {
        await db.updatePartnerRequestStatus(request.id, 'rejected');
    }

    try {
        await bot.sendMessage(telegramId,
            '❌ عذراً، تم رفض طلب الشراكة.\n\nيمكنك التقدم بطلب جديد لاحقاً.'
        );
    } catch (e) {
        console.error('Error notifying partner:', e.message);
    }
}

module.exports = {
    handlePartnerCommand,
    handlePartnerStep,
    isInPartnerFlow,
    approvePartner,
    rejectPartner,
};
