// Vercel Serverless Function: Weekly 3-Number Price Index
// Endpoint: GET & POST /api/prices

import { DEFAULT_PRICES, isDbConfigured, dbSelect, dbInsert, dbUpdate } from './_supabase.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-admin-pin');

  if (req.method === 'OPTIONS') return res.status(200).end();

  if (req.method === 'GET') {
    const dbRes = await dbSelect('weekly_prices', 'is_active=eq.true&order=crop.asc');
    if (dbRes.configured && !dbRes.error && Array.isArray(dbRes.data) && dbRes.data.length > 0) {
      return res.status(200).json({
        ok: true,
        mode: 'live',
        dbConnected: true,
        prices: dbRes.data
      });
    }
    return res.status(200).json({
      ok: true,
      mode: 'demo',
      dbConnected: isDbConfigured() && !dbRes.error,
      warning: dbRes.error || null,
      prices: DEFAULT_PRICES
    });
  }

  if (req.method === 'POST') {
    const expectedPin = process.env.ADMIN_PIN || '4488';
    const providedPin = String(req.headers['x-admin-pin'] || req.body?.pin || '').trim();
    if (providedPin !== expectedPin) {
      return res.status(401).json({ ok: false, error: 'Unauthorized: invalid admin PIN' });
    }

    const body = req.body || {};
    const crop = String(body.crop || '').trim();
    const state = String(body.state || '').trim();
    const weekLabel = String(body.week_label || '2026-W52').trim();
    const mandiRate = Number(body.mandi_rate);
    const exportRate = Number(body.export_rate);
    const exportPowderRate = (body.export_powder_rate === '' || body.export_powder_rate === null || body.export_powder_rate === undefined)
      ? null
      : Number(body.export_powder_rate);
    const directTargetRate = Number(body.direct_target_rate);
    const advisoryNote = String(body.advisory_note || '').trim() || null;

    if (!crop || !state || Number.isNaN(mandiRate) || Number.isNaN(exportRate) || Number.isNaN(directTargetRate)) {
      return res.status(400).json({
        ok: false,
        error: 'Required fields: crop, state, mandi_rate, export_rate, direct_target_rate'
      });
    }

    const row = {
      crop,
      state,
      week_label: weekLabel,
      mandi_rate: mandiRate,
      export_rate: exportRate,
      export_powder_rate: Number.isNaN(exportPowderRate) ? null : exportPowderRate,
      direct_target_rate: directTargetRate,
      advisory_note: advisoryNote,
      is_active: true
    };

    if (!isDbConfigured()) {
      return res.status(200).json({
        ok: true,
        mode: 'demo',
        dbConnected: false,
        message: 'Supabase env vars not set yet — returning preview row.',
        saved: { id: `demo-${Date.now()}`, ...row, created_at: new Date().toISOString() }
      });
    }

    // Mark previous active row(s) for this crop inactive
    const deactivate = await dbUpdate(
      'weekly_prices',
      `crop=eq.${encodeURIComponent(crop)}&is_active=eq.true`,
      { is_active: false }
    );
    if (deactivate.error) {
      return res.status(500).json({ ok: false, error: `Failed to deactivate old price: ${deactivate.error}` });
    }

    const insertRes = await dbInsert('weekly_prices', row);
    if (insertRes.error) {
      return res.status(500).json({ ok: false, error: `Failed to save price: ${insertRes.error}` });
    }

    return res.status(200).json({
      ok: true,
      mode: 'live',
      dbConnected: true,
      saved: Array.isArray(insertRes.data) ? insertRes.data[0] : insertRes.data
    });
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
}
