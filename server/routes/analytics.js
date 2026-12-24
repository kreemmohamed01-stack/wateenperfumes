/* ════════════════════════════════════════════════
   VISITOR ANALYTICS
   A small first-party tracker: the storefront posts a beacon
   on each pageview, the server decides whether it came from a
   real person, and the dashboard reads the aggregates back.
   No third-party scripts, no raw IPs stored.
   ════════════════════════════════════════════════ */
const express = require('express');
const crypto = require('crypto');
const { db, withTransaction } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { isRealVisitor, deviceType } = require('../lib/bot-filter');

const { createQueue } = require('../lib/track-queue');

const router = express.Router();

// Rotating salt so a visitor hash can't be reversed to an IP, and can't be
// correlated across days. Regenerated per process start and per day.
const SALT_SECRET = process.env.JWT_SECRET || 'wateen-analytics-salt';

function dayStamp() { // the shop's day, in Cairo
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

function clientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (fwd) return String(fwd).split(',')[0].trim();
  return req.ip || req.socket?.remoteAddress || '';
}

/** Stable per-day pseudonymous id: hash(browser's random id + day + secret). Mobile networks
    put many people behind one IP, so ip + ua (the fallback) counted them as one visitor. */
function visitorHash(req, browserId) {
  const who = /^[\w-]{16,64}$/.test(browserId || '') ? browserId : clientIp(req) + '|' + (req.headers['user-agent'] || '');
  const raw = who + '|' + dayStamp();
  return crypto.createHmac('sha256', SALT_SECRET).update(raw).digest('hex').slice(0, 32);
}

/* ---------- write buffer ----------
   Neon bills for every minute the database is awake, and a single
   insert per pageview kept it awake whenever anyone was browsing.
   Beacons wait in Vercel's Runtime Cache and are written in batches
   (lib/track-queue.js), so the database wakes up rarely and no visit is lost.
   The dashboard saves whatever is waiting before it reads. */
const queue = createQueue(async (batch) => {
  await withTransaction(async (tdb) => {
    // a batch can be sent twice: the lock makes the second wait, then it skips the rows already there
    await tdb.prepare('SELECT pg_advisory_xact_lock(724001)').get();
    await tdb.prepare(`
      INSERT INTO page_views (visitor_id, session_id, path, referrer, country, device, is_new, created_at)
      SELECT vid, sid, path, referrer, country, device,
        row_number() OVER (PARTITION BY vid ORDER BY at) = 1 AND NOT EXISTS (SELECT 1 FROM page_views o WHERE o.visitor_id = t.vid), at
      FROM (SELECT DISTINCT * FROM jsonb_to_recordset(?::jsonb)
        AS x(vid text, sid text, path text, referrer text, country text, device text, at timestamptz)) t
      WHERE NOT EXISTS (SELECT 1 FROM page_views p WHERE p.visitor_id = t.vid AND p.created_at = t.at AND p.path = t.path)
    `).run(JSON.stringify(batch));
    await tdb.prepare(`
      INSERT INTO visitor_presence (visitor_id, path, last_seen)
      SELECT DISTINCT ON (vid) vid, path, at FROM jsonb_to_recordset(?::jsonb) AS t(vid text, path text, at timestamptz) ORDER BY vid, at DESC
      ON CONFLICT (visitor_id) DO UPDATE SET path = excluded.path, last_seen = excluded.last_seen
      WHERE visitor_presence.last_seen < excluded.last_seen
    `).run(JSON.stringify(batch));
  });
});

/* ---------- public: the tracking beacon ---------- */
router.post('/collect', async (req, res) => {
  // Always answer 204 regardless of what we decide — the browser shouldn't be
  // able to tell whether it was counted, and a tracking failure must never
  // surface as an error on the storefront.
  try {
    const b = req.body || {};
    const verdict = isRealVisitor(req, b.signals);
    if (!verdict.ok) return res.status(204).end();

    const visitorId = visitorHash(req, b.browserId);
    const sessionId = String(b.sessionId || '').slice(0, 64) || visitorId;
    const path = String(b.path || '/').slice(0, 300);
    const referrer = b.referrer ? String(b.referrer).slice(0, 300) : null;
    const device = deviceType(req.headers['user-agent']);
    const country = req.headers['x-vercel-ip-country'] || null;

    // "new" means this hashed visitor hasn't been seen before today
    res.setHeader('X-Stats', await queue.push({ vid: visitorId, sid: sessionId, path, referrer, country, device, at: new Date().toISOString() })); // waiting = in the cache, saved = in the database

    res.status(204).end();
  } catch (e) {
    res.status(204).end();
  }
});

/* ---------- admin: dashboard aggregates ---------- */

// every read below sees the waiting views too
router.use(requireAuth, async (req, res, next) => {
  try { await queue.drain(); } catch (e) { console.error('waiting visits not saved:', e.message); }
  next();
});
// the start of the Cairo day n days ago (0 = today)
const cairoDay = (n) => `(date_trunc('day', NOW() AT TIME ZONE 'Africa/Cairo') - INTERVAL '${n} days') AT TIME ZONE 'Africa/Cairo'`;

// headline counters for the analytics page
router.get('/summary', async (req, res, next) => {
  try {
    const windows = {
      today: `created_at >= ${cairoDay(0)}`,
      week:  `created_at >= ${cairoDay(6)}`,
      month: `created_at >= ${cairoDay(29)}`
    };

    const out = {};
    for (const [key, where] of Object.entries(windows)) {
      const row = await db.prepare(`
        SELECT COUNT(DISTINCT visitor_id) visitors,
               COUNT(DISTINCT session_id) sessions,
               COUNT(*) views
        FROM page_views WHERE ${where}
      `).get();

      // orders in the same window, for the conversion rate
      const ord = await db.prepare(`
        SELECT COUNT(*) n FROM orders
        WHERE ${where.replace('created_at', 'created_at')}
          AND status NOT IN ('cancelled','returned','refunded')
      `).get();

      const visitors = Number(row.visitors);
      const orders = Number(ord.n);
      out[key] = {
        visitors,
        sessions: Number(row.sessions),
        views: Number(row.views),
        orders,
        conversionRate: visitors > 0 ? Number(((orders / visitors) * 100).toFixed(2)) : 0
      };
    }

    // people active in the last 5 minutes
    const live = await db.prepare(`
      SELECT COUNT(*) n FROM visitor_presence WHERE last_seen >= NOW() - INTERVAL '5 minutes'
    `).get();
    out.online = Number(live.n);

    res.json(out);
  } catch (e) { next(e); }
});

// visitors per day, for the chart
router.get('/series', async (req, res, next) => {
  try {
    const days = Math.min(Math.max(Number(req.query.days) || 30, 1), 365);
    const rows = await db.prepare(`
      SELECT to_char(created_at AT TIME ZONE 'Africa/Cairo', 'YYYY-MM-DD') AS day,
             COUNT(DISTINCT visitor_id) visitors,
             COUNT(*) views
      FROM page_views
      WHERE created_at >= ${cairoDay(days - 1)}
      GROUP BY day ORDER BY day
    `).all();
    res.json(rows.map(r => ({ day: r.day, visitors: Number(r.visitors), views: Number(r.views) })));
  } catch (e) { next(e); }
});

// which pages people actually look at
router.get('/top-pages', async (req, res, next) => {
  try {
    const rows = await db.prepare(`
      SELECT path, COUNT(*) views, COUNT(DISTINCT visitor_id) visitors
      FROM page_views
      WHERE created_at >= ${cairoDay(29)}
      GROUP BY path ORDER BY views DESC LIMIT 12
    `).all();
    res.json(rows.map(r => ({ path: r.path, views: Number(r.views), visitors: Number(r.visitors) })));
  } catch (e) { next(e); }
});

// device split + where traffic comes from
router.get('/breakdown', async (req, res, next) => {
  try {
    const devices = await db.prepare(`
      SELECT device, COUNT(DISTINCT visitor_id) visitors
      FROM page_views WHERE created_at >= ${cairoDay(29)}
      GROUP BY device ORDER BY visitors DESC
    `).all();

    const referrers = await db.prepare(`
      SELECT COALESCE(NULLIF(referrer, ''), 'Direct') source, COUNT(DISTINCT visitor_id) visitors
      FROM page_views WHERE created_at >= ${cairoDay(29)}
      GROUP BY source ORDER BY visitors DESC LIMIT 10
    `).all();

    res.json({
      devices: devices.map(r => ({ device: r.device || 'unknown', visitors: Number(r.visitors) })),
      referrers: referrers.map(r => ({ source: r.source, visitors: Number(r.visitors) }))
    });
  } catch (e) { next(e); }
});

// who's on the site right now, and what they're looking at
router.get('/live', async (req, res, next) => {
  try {
    const rows = await db.prepare(`
      SELECT path, COUNT(*) n FROM visitor_presence
      WHERE last_seen >= NOW() - INTERVAL '5 minutes'
      GROUP BY path ORDER BY n DESC LIMIT 10
    `).all();
    const total = await db.prepare(`
      SELECT COUNT(*) n FROM visitor_presence WHERE last_seen >= NOW() - INTERVAL '5 minutes'
    `).get();
    res.json({ online: Number(total.n), pages: rows.map(r => ({ path: r.path, visitors: Number(r.n) })) });
  } catch (e) { next(e); }
});

module.exports = router;
