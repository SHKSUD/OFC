// Vercel Serverless Function: 48-Hr Village Grading Logs
// Endpoint: GET & POST /api/grading

import { isDbConfigured, dbSelect, dbInsert, dbUpdate } from './_supabase.js';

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
    const lotCode = String(body.lot_code || 'LOT-AS-2026-W52').trim();
    const farmerCode = String(body.farmer_code || '').trim().toUpperCase();
    const agentName = String(body.agent_name || 'Field Agent').trim();
    const crop = String(body.crop || '').trim();
    const weightKg = Number(body.weight_kg);
    const moisturePct = Number(body.moisture_pct);
    const grade = String(body.grade || '').trim();
    const crateCount = Number(body.crate_count || 0);
    const photoUrl = String(body.photo_url || '').trim() || null;
    const notes = String(body.notes || '').trim() || null;

    if (!farmerCode || !crop || Number.isNaN(weightKg) || weightKg <= 0 || Number.isNaN(moisturePct) || !grade) {
      return res.status(400).json({
        ok: false,
        error: 'Required fields: farmer_code, crop, weight_kg (> 0), moisture_pct, grade'
      });
    }

    const logEntry = {
      lot_code: lotCode,
      farmer_code: farmerCode,
      agent_name: agentName,
      crop,
      weight_kg: weightKg,
      moisture_pct: moisturePct,
      grade,
      crate_count: Number.isNaN(crateCount) ? 0 : Math.max(0, Math.round(crateCount)),
      photo_url: photoUrl,
      notes
    };

    if (!isDbConfigured()) {
      return res.status(200).json({
        ok: true,
        mode: 'demo',
        dbConnected: false,
        commitmentUpdated: false,
        log: { id: `demo-grade-${Date.now()}`, ...logEntry, graded_at: new Date().toISOString() }
      });
    }

    const insertRes = await dbInsert('grading_logs', logEntry);
    if (insertRes.error) {
      return res.status(500).json({ ok: false, error: `Failed to save grading log: ${insertRes.error}` });
    }

    // Mark matching active lot commitments as GRADED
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
      log: Array.isArray(insertRes.data) ? insertRes.data[0] : insertRes.data
    });
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
}
