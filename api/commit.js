// Vercel Serverless Function: 1-Tap Farmer Lot Commitment (Web & Mobile Self-Serve)
// Endpoint: POST /api/commit
// Parity with replying "YES" on WhatsApp: registers/updates farmer, joins 20-50t pooled lot, returns Digital Pass & WhatsApp receipt

import { DEFAULT_PRICES, getCropProfile, isDbConfigured, dbSelect, dbInsert, dbUpsert } from './_supabase.js';

function normalizePhone(raw) {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  return digits.length === 10 ? '91' + digits : digits;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  const body = req.body || {};
  const crop = String(body.crop || 'Karbi Anglong Ginger').trim();
  const prof = getCropProfile(crop);
  const state = String(body.state || prof.state || 'Assam').trim();
  const district = String(body.district || prof.cluster || 'Karbi Anglong').trim();
  const name = String(body.name || 'Farmer').trim();
  const phone = normalizePhone(body.phone);
  const tonnes = Number(body.committed_tonnes || body.volume || 1.2);
  const channel = String(body.channel || 'NERAMAC').trim().toUpperCase();
  const language = String(body.language || 'Assamese + English').trim();

  if (!name || Number.isNaN(tonnes) || tonnes <= 0) {
    return res.status(400).json({ ok: false, error: 'Please provide farmer name and harvest tonnes (> 0).' });
  }

  const stCode = prof.stateCode || 'NE';
  const suffix = phone ? phone.slice(-3) : String(Math.floor(100 + Math.random() * 899));
  const farmerCode = String(body.farmer_code || `OF-${stCode}-${suffix}`).trim().toUpperCase();
  const lotCode = `LOT-${stCode}-2026-W52`;

  let priceRow = DEFAULT_PRICES.find((p) => p.crop.toLowerCase() === crop.toLowerCase()) || DEFAULT_PRICES[0];
  if (isDbConfigured()) {
    const pRes = await dbSelect('weekly_prices', `crop=eq.${encodeURIComponent(crop)}&is_active=eq.true&limit=1`);
    if (!pRes.error && Array.isArray(pRes.data) && pRes.data.length > 0) priceRow = pRes.data[0];
  }

  const targetRate = Number(priceRow.direct_target_rate || 68);
  const cratesNeeded = Math.max(1, Math.ceil((tonnes * 1000) / (prof.moisture.kgPerCrate || 25)));
  const estDirectPayoutInr = Math.round(tonnes * 1000 * (1 - prof.rotOneFarm) * targetRate);

  let dbSaved = false;
  let pooledTonnes = Number((7.3 + tonnes).toFixed(2));

  if (isDbConfigured()) {
    await dbUpsert(
      'farmers',
      {
        farmer_code: farmerCode,
        name,
        phone: phone || `unlisted-${farmerCode}`,
        state,
        district,
        crop,
        expected_tonnes: tonnes,
        language,
        harvest_window: prof.harvestWindow,
        status: 'ACTIVE'
      },
      'phone'
    );

    const ins = await dbInsert('lot_commitments', {
      lot_code: lotCode,
      farmer_code: farmerCode,
      farmer_phone: phone || 'N/A',
      crop,
      state,
      committed_tonnes: tonnes,
      target_rate: targetRate,
      channel,
      status: 'COMMITTED'
    });
    dbSaved = !ins.error;

    const poolRes = await dbSelect('lot_commitments', `crop=eq.${encodeURIComponent(crop)}&status=in.(COMMITTED,GRADED)`);
    if (!poolRes.error && Array.isArray(poolRes.data) && poolRes.data.length > 0) {
      pooledTonnes = Number(poolRes.data.reduce((s, r) => s + Number(r.committed_tonnes || 0), 0).toFixed(2));
    }
  }

  const adminPhone = normalizePhone(process.env.ONEFARM_ADMIN_PHONE || '918368289737');
  const receiptLines = [
    `[OneFarm Lot Commitment Pass - ${lotCode}]`,
    `Farmer: ${name} (${farmerCode})`,
    `Cluster: ${district}, ${state}`,
    `Crop: ${crop} (${tonnes} Tonnes)`,
    `Direct ${channel} / Buyer Target: Rs.${targetRate}/kg`,
    `48-Hr Grading Prep: ~${cratesNeeded} ventilated mesh crates`,
    `Pooled Lot Status: ${pooledTonnes}t / 20t export threshold`,
    ``,
    `Please confirm my 48-Hr Village Grading slot.`
  ];
  const receiptText = receiptLines.join('\n');
  const whatsappUrl = `https://wa.me/${adminPhone}?text=${encodeURIComponent(receiptText)}`;

  // Optional live outbound WhatsApp confirmation if Meta Cloud API is configured
  let whatsappSent = false;
  const waToken = process.env.WHATSAPP_TOKEN;
  const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (waToken && waPhoneId && phone) {
    try {
      const mRes = await fetch(`https://graph.facebook.com/v21.0/${waPhoneId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${waToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: phone,
          type: 'text',
          text: { body: receiptText }
        })
      });
      whatsappSent = mRes.ok;
    } catch (e) {
      whatsappSent = false;
    }
  }

  return res.status(200).json({
    ok: true,
    mode: dbSaved ? 'live' : 'demo',
    dbSaved,
    whatsappSent,
    commitment: {
      id: `comm-${Date.now()}`,
      lot_code: lotCode,
      farmer_code: farmerCode,
      name,
      farmer_phone: phone,
      crop,
      state,
      district,
      committed_tonnes: tonnes,
      target_rate: targetRate,
      channel,
      crates_needed: cratesNeeded,
      est_direct_payout_inr: estDirectPayoutInr,
      pooled_tonnes: pooledTonnes,
      target_lot_tonnes: 20,
      status: 'COMMITTED',
      created_at: new Date().toISOString()
    },
    whatsappUrl,
    receiptText
  });
}
