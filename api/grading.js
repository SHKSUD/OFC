// Vercel Serverless Function: 48-Hr Village Grading Logs + IoT-Ready Moisture QC & Digital Farmer Receipt
// Endpoint: GET & POST /api/grading

import { DEFAULT_PRICES, getCropProfile, evaluateMoisture, isDbConfigured, dbSelect, dbInsert, dbUpdate } from './_supabase.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-admin-pin');

  if (req.method === 'OPTIONS') return res.status(200).end();

  if (req.method === 'GET') {
    const dbRes = await dbSelect('grading_logs', 'order=graded_at.desc&limit=100');
    if (dbRes.configured && !dbRes.error) {
      return res.status(200).json({
        ok: true,
        mode: 'live',
        dbConnected: true,
        logs: dbRes.data || []
      });
    }
    return res.status(200).json({
      ok: true,
      mode: 'demo',
      dbConnected: false,
      warning: dbRes.error || null,
      logs: []
    });
  }

  if (req.method === 'POST') {
    const body = req.body || {};
    const crop = String(body.crop || '').trim();
    const prof = getCropProfile(crop);
    const lotCode = String(body.lot_code || `LOT-${prof.stateCode}-2026-W52`).trim();
    const farmerCode = String(body.farmer_code || '').trim().toUpperCase();
    const farmerPhone = String(body.farmer_phone || '').replace(/[^\d]/g, '');
    const agentName = String(body.agent_name || 'Field Agent').trim();
    const weightKg = Number(body.weight_kg);
    const moisturePct = Number(body.moisture_pct);
    const grade = String(body.grade || '').trim();
    const autoCrates = Math.max(1, Math.ceil(weightKg / (prof.moisture.kgPerCrate || 25)));
    const crateCount = Number(body.crate_count) > 0 ? Math.round(Number(body.crate_count)) : autoCrates;
    const photoUrl = String(body.photo_url || '').trim() || null;
    const notes = String(body.notes || '').trim() || null;

    if (!farmerCode || !crop || Number.isNaN(weightKg) || weightKg <= 0 || Number.isNaN(moisturePct) || !grade) {
      return res.status(400).json({
        ok: false,
        error: 'Required fields: farmer_code, crop, weight_kg (> 0), moisture_pct, grade'
      });
    }

    const moistureEval = evaluateMoisture(crop, moisturePct);
    let priceRow = DEFAULT_PRICES.find((p) => p.crop.toLowerCase() === crop.toLowerCase()) || DEFAULT_PRICES[0];
    if (isDbConfigured()) {
      const pRes = await dbSelect('weekly_prices', `crop=eq.${encodeURIComponent(crop)}&is_active=eq.true&limit=1`);
      if (!pRes.error && Array.isArray(pRes.data) && pRes.data.length > 0) priceRow = pRes.data[0];
    }

    const rateMultiplier = /^A/i.test(grade) ? 1.0 : (/^B/i.test(grade) ? 0.85 : 0);
    const unitRate = Math.round(Number(priceRow.direct_target_rate || 68) * rateMultiplier);
    const estimatedPayoutInr = Math.round(weightKg * unitRate);

    const receiptText = [
      `[OneFarm Verified 48-Hr QC Receipt]`,
      `Farmer ID: ${farmerCode} | Lot: ${lotCode}`,
      `Crop: ${crop}`,
      `Net Graded Weight: ${weightKg} kg (${crateCount} ventilated crates)`,
      `Digital Moisture: ${moisturePct}% (${moistureEval.status})`,
      `QC Grade: ${grade}`,
      `Est. Direct Buyer / NERAMAC Settlement: Rs.${estimatedPayoutInr.toLocaleString('en-IN')} (@ Rs.${unitRate}/kg)`,
      `Inspected by: ${agentName}`
    ].join('\n');

    const targetWa = farmerPhone
      ? (farmerPhone.length === 10 ? '91' + farmerPhone : farmerPhone)
      : String(process.env.ONEFARM_ADMIN_PHONE || '918368289737').replace(/[^\d]/g, '');
    const whatsappReceiptUrl = `https://wa.me/${targetWa}?text=${encodeURIComponent(receiptText)}`;

    const logEntry = {
      lot_code: lotCode,
      farmer_code: farmerCode,
      agent_name: agentName,
      crop,
      weight_kg: weightKg,
      moisture_pct: moisturePct,
      grade,
      crate_count: crateCount,
      photo_url: photoUrl,
      notes
    };

    if (!isDbConfigured()) {
      return res.status(200).json({
        ok: true,
        mode: 'demo',
        dbConnected: false,
        commitmentUpdated: false,
        moistureEvaluation: moistureEval,
        estimatedPayoutInr,
        unitRateInr: unitRate,
        receiptText,
        whatsappReceiptUrl,
        log: { id: `demo-grade-${Date.now()}`, ...logEntry, graded_at: new Date().toISOString() }
      });
    }

    const insertRes = await dbInsert('grading_logs', logEntry);
    if (insertRes.error) {
      return res.status(500).json({ ok: false, error: `Failed to save grading log: ${insertRes.error}` });
    }

    const updRes = await dbUpdate(
      'lot_commitments',
      `farmer_code=eq.${encodeURIComponent(farmerCode)}&status=eq.COMMITTED`,
      { status: 'GRADED', lot_code: lotCode }
    );

    return res.status(200).json({
      ok: true,
      mode: 'live',
      dbConnected: true,
      commitmentUpdated: !updRes.error && Array.isArray(updRes.data) && updRes.data.length > 0,
      moistureEvaluation: moistureEval,
      estimatedPayoutInr,
      unitRateInr: unitRate,
      receiptText,
      whatsappReceiptUrl,
      log: Array.isArray(insertRes.data) ? insertRes.data[0] : insertRes.data
    });
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
}
