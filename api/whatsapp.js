// Vercel Serverless Function: Real Meta WhatsApp Business Cloud API Sender
// Endpoint: POST /api/whatsapp
// Actions: onboard | monday_signal | buyer_inquiry | broadcast_monday
// Env Vars:
//   WHATSAPP_TOKEN            - Meta Cloud API Permanent Access Token
//   WHATSAPP_PHONE_NUMBER_ID  - Meta WhatsApp Business Phone Number ID
//   ONEFARM_ADMIN_PHONE       - Optional (defaults to 918368289737)
//   ADMIN_PIN                 - Optional (defaults to 4488)

import { DEFAULT_PRICES, isDbConfigured, dbSelect, dbUpsert } from './_supabase.js';

function normalizePhone(raw) {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  return digits.length === 10 ? '91' + digits : digits;
}

async function getPriceForCrop(crop) {
  if (isDbConfigured()) {
    const res = await dbSelect('weekly_prices', `crop=eq.${encodeURIComponent(crop)}&is_active=eq.true&limit=1`);
    if (!res.error && Array.isArray(res.data) && res.data.length > 0) {
      return res.data[0];
    }
  }
  return DEFAULT_PRICES.find((p) => p.crop.toLowerCase() === String(crop || '').toLowerCase()) || DEFAULT_PRICES[0];
}

function buildMondayMessage(price, name, farmerId) {
  const powderPart = price.export_powder_rate ? ` | Rs.${price.export_powder_rate}/kg powder` : '';
  const lines = [
    `[OneFarm Monday Signal - ${price.crop}]`,
    `Hello ${name} (${farmerId}),`,
    `1. Local Mandi Rate: Rs.${price.mandi_rate}/kg`,
    `2. Export Reference: Rs.${price.export_rate}/kg fresh${powderPart}`,
    `3. Direct NERAMAC / Buyer Target: Rs.${price.direct_target_rate}/kg`
  ];
  if (price.advisory_note) lines.push(``, `Tip: ${price.advisory_note}`);
  lines.push(``, `Reply YES to join this week's 20-50t graded lot (48-hr village pickup).`, `Reply STORAGE for zero-rot curing steps.`);
  return lines.join('\n');
}

async function sendMetaMessage(token, phoneNumberId, payload) {
  const metaRes = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });
  const metaJson = await metaRes.json();
  return { ok: metaRes.ok, json: metaJson };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-admin-pin');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  const token = process.env.WHATSAPP_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const adminPhone = normalizePhone(process.env.ONEFARM_ADMIN_PHONE || '918368289737');

  const body = req.body || {};
  const {
    action = 'onboard',
    farmerPhone,
    name = 'Farmer',
    farmerId = 'OF-AS-205',
    state = 'Assam',
    dist = 'Karbi Anglong',
    crop = 'Karbi Anglong Ginger',
    volume = '1.2',
    floorPrice,
    lang = 'Assamese + English',
    windowStr = 'Nov-Dec 2026'
  } = body;

  // ── BATCH BROADCAST MONDAY SIGNAL (Admin Protected) ──
  if (action === 'broadcast_monday') {
    const expectedPin = process.env.ADMIN_PIN || '4488';
    const providedPin = String(req.headers['x-admin-pin'] || body.pin || '').trim();
    if (providedPin !== expectedPin) {
      return res.status(401).json({ ok: false, error: 'Unauthorized: invalid admin PIN' });
    }

    const price = await getPriceForCrop(crop);
    let targetFarmers = [];

    if (isDbConfigured()) {
      let query = 'status=eq.ACTIVE&order=created_at.desc&limit=500';
      if (body.crop) query += `&crop=eq.${encodeURIComponent(body.crop)}`;
      if (body.state && body.state !== 'ALL') query += `&state=eq.${encodeURIComponent(body.state)}`;
      const fRes = await dbSelect('farmers', query);
      if (!fRes.error && Array.isArray(fRes.data)) {
        targetFarmers = fRes.data;
      }
    }

    if (targetFarmers.length === 0 && Array.isArray(body.farmers)) {
      targetFarmers = body.farmers;
    }

    const previews = [];
    let sent = 0;
    const whatsappLive = Boolean(token && phoneNumberId);

    for (const f of targetFarmers) {
      const fPhone = normalizePhone(f.phone);
      const fCode = f.farmer_code || f.id || 'OF-NA';
      const fName = f.name || 'Farmer';
      const msgText = buildMondayMessage(price, fName, fCode);

      if (whatsappLive && fPhone) {
        try {
          const r = await sendMetaMessage(token, phoneNumberId, {
            messaging_product: 'whatsapp',
            to: fPhone,
            type: 'interactive',
            interactive: {
              type: 'button',
              body: { text: msgText },
              action: {
                buttons: [
                  { type: 'reply', reply: { id: `LOCK_${fCode}`, title: 'YES - Join Lot' } },
                  { type: 'reply', reply: { id: `ROT_${fCode}`, title: 'Storage Advisory' } }
                ]
              }
            }
          });
          if (r.ok) sent += 1;
          previews.push({ farmer_code: fCode, name: fName, phone: fPhone, sent: r.ok, message: msgText });
        } catch (err) {
          previews.push({ farmer_code: fCode, name: fName, phone: fPhone, sent: false, error: err.message, message: msgText });
        }
      } else {
        previews.push({ farmer_code: fCode, name: fName, phone: fPhone, sent: false, message: msgText });
      }
    }

    return res.status(200).json({
      ok: true,
      mode: whatsappLive ? 'meta_cloud_api_live' : 'fallback_preview',
      dbConnected: isDbConfigured(),
      priceUsed: price,
      total: targetFarmers.length,
      sent,
      previews
    });
  }

  // ── SINGLE ACTIONS: onboard | monday_signal | buyer_inquiry ──
  const normalizedFarmer = normalizePhone(farmerPhone);
  let dbSaved = false;
  let dbError = null;

  if (action === 'onboard' && isDbConfigured()) {
    const phoneForDb = normalizedFarmer || `unlisted-${farmerId}`;
    const upsertRes = await dbUpsert(
      'farmers',
      {
        farmer_code: farmerId,
        name,
        phone: phoneForDb,
        state,
        district: dist,
        crop,
        expected_tonnes: Number(volume) || 0,
        language: lang,
        harvest_window: windowStr,
        status: 'ACTIVE'
      },
      'phone'
    );
    dbSaved = !upsertRes.error;
    dbError = upsertRes.error;
  }

  const livePrice = await getPriceForCrop(crop);
  const effectiveFloor = floorPrice || livePrice.direct_target_rate;

  let textPayload = '';
  if (action === 'monday_signal') {
    const signalPrice = floorPrice ? { ...livePrice, direct_target_rate: floorPrice } : livePrice;
    textPayload = buildMondayMessage(signalPrice, name, farmerId);
  } else if (action === 'buyer_inquiry') {
    textPayload = [
      `[OneFarm Direct Lot Inquiry - ${farmerId}]`,
      `Name: ${name}`,
      `Region: ${state}`,
      `Produce: ${crop}`,
      `Volume: ${volume} (${windowStr})`,
      `Contact: ${farmerPhone || 'N/A'}`
    ].join('\n');
  } else {
    textPayload = [
      `[OneFarm Farmer Onboarding Confirmed]`,
      `Farmer ID: ${farmerId}`,
      `Name: ${name}`,
      `Cluster: ${dist}, ${state}`,
      `Crop: ${crop}`,
      `Expected Harvest: ${volume} Tonnes (${windowStr})`,
      `Direct Buyer / NERAMAC Reference: Rs.${effectiveFloor}/kg`,
      `Language: ${lang}`,
      ``,
      `Your private 1-on-1 Monday Price Signal & 48-Hr Village Grading support are now active.`
    ].join('\n');
  }

  const fallbackUrl = `https://wa.me/${adminPhone}?text=${encodeURIComponent(textPayload)}`;

  if (!token || !phoneNumberId) {
    return res.status(200).json({
      ok: false,
      mode: 'fallback_wa_me',
      dbSaved,
      dbError,
      priceUsed: livePrice,
      message: 'Meta WhatsApp Cloud API env vars not configured yet. Using direct WhatsApp handoff.',
      fallbackUrl,
      preview: textPayload
    });
  }

  try {
    const targetRecipient = (action === 'buyer_inquiry' || !normalizedFarmer) ? adminPhone : normalizedFarmer;
    const metaBody = action === 'monday_signal'
      ? {
          messaging_product: 'whatsapp',
          to: targetRecipient,
          type: 'interactive',
          interactive: {
            type: 'button',
            body: { text: textPayload },
            action: {
              buttons: [
                { type: 'reply', reply: { id: `LOCK_${farmerId}`, title: 'YES - Join Lot' } },
                { type: 'reply', reply: { id: `ROT_${farmerId}`, title: 'Storage Advisory' } }
              ]
            }
          }
        }
      : {
          messaging_product: 'whatsapp',
          to: targetRecipient,
          type: 'text',
          text: { preview_url: false, body: textPayload }
        };

    const { ok, json } = await sendMetaMessage(token, phoneNumberId, metaBody);
    if (!ok) {
      return res.status(200).json({
        ok: false,
        mode: 'meta_api_error',
        dbSaved,
        dbError,
        error: json?.error?.message || 'Meta API rejected request',
        fallbackUrl
      });
    }

    return res.status(200).json({
      ok: true,
      mode: 'meta_cloud_api_live',
      dbSaved,
      dbError,
      priceUsed: livePrice,
      messageId: json?.messages?.[0]?.id || null,
      recipient: targetRecipient
    });
  } catch (err) {
    return res.status(200).json({
      ok: false,
      mode: 'network_fallback',
      dbSaved,
      dbError,
      error: err.message,
      fallbackUrl
    });
  }
}
