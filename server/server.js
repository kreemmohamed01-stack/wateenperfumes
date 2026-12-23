require('dotenv').config({ quiet: true });
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const { initSchema } = require('./db');

const ROOT = path.join(__dirname, '..');

const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const categoryRoutes = require('./routes/categories');
const brandRoutes = require('./routes/brands');
const orderRoutes = require('./routes/orders');
const customerRoutes = require('./routes/customers');
const inventoryRoutes = require('./routes/inventory');
const couponRoutes = require('./routes/coupons');
const reviewRoutes = require('./routes/reviews');
const notificationRoutes = require('./routes/notifications');
const activityRoutes = require('./routes/activity');
const settingsRoutes = require('./routes/settings');
const overviewRoutes = require('./routes/overview');
const publicCatalogRoutes = require('./routes/public-catalog');
const { sitemapHandler, metaFeedHandler } = require('./routes/public-catalog');
const storefrontCache = require('./lib/storefront-cache');
const { cdnCache, purgeStore } = require('./lib/cdn');
const staffRoutes = require('./routes/staff');
const analyticsRoutes = require('./routes/analytics');
const metaCapi = require('./lib/meta-capi');

const app = express();
app.disable('x-powered-by');

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

/* ---------- public API (no auth) — used by the storefront itself ---------- */
// Public storefront reads (catalog, bootstrap, categories, brands, settings,
// sitemap, feed) are identical for every visitor, so let Vercel's edge cache
// answer them instead of waking this function and the US database on every
// page view. The copy is kept for hours and cleared after every dashboard save
// and every order (lib/cdn.js), so changes show on the next page load. Only
// Vercel reads these headers, and it only caches successful responses.
app.get(['/api/public/*splat', '/sitemap.xml', '/api/sitemap.xml', '/meta-catalog.xml', '/api/meta-catalog.xml'],
  (req, res, next) => { cdnCache(res, /coupons/.test(req.path) ? { ttl: 600 } : {}); next(); }); // a coupon can expire by itself

app.use('/api/public', publicCatalogRoutes);
app.use('/api/public/settings', (req, res, next) => settingsRoutes.publicSettings(req, res, next));
app.post('/api/public/orders', (req, res, next) => orderRoutes.createPublicOrder(req, res, next));
app.post('/api/public/coupons/validate', (req, res, next) => couponRoutes.validatePublic(req, res, next));
app.get('/api/public/coupons/featured', (req, res, next) => couponRoutes.featuredPublic(req, res, next));
app.post('/api/public/reviews', (req, res, next) => reviewRoutes.submitPublic(req, res, next));
// browser pixel events mirrored to Meta's Conversions API (see meta-pixel.js)
app.post('/api/public/meta-event', metaCapi.relayHandler);
// footer newsletter: no mailing list yet, so each sign-up lands in the
// dashboard's notifications (type "newsletter") for the team to follow up
app.post('/api/public/newsletter', async (req, res) => {
  const email = String((req.body && req.body.email) || '').trim().toLowerCase().slice(0, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email.' });
  try { await require('./lib/notify').notify('newsletter', 'New newsletter sign-up', email); } catch (e) { /* never block the visitor */ }
  res.json({ ok: true });
});

// sitemap.xml is generated live from the DB (products/brands change over
// time), so it's served through the API rather than as a static file. On
// Vercel, vercel.json rewrites /sitemap.xml to this same function.
// Product pages are rendered on the server so every product has its own
// title, description, canonical, <h1> and Product schema (see product-page.js).
app.get(['/product.html', '/api/product-page'], require('./routes/product-page').productPageHandler);
app.get('/sitemap.xml', sitemapHandler);
app.get('/api/sitemap.xml', sitemapHandler);
// Meta Commerce Manager product feed (scheduled data feed URL); vercel.json
// rewrites the friendly /meta-catalog.xml to this function too.
app.get('/meta-catalog.xml', metaFeedHandler);
app.get('/api/meta-catalog.xml', metaFeedHandler);

/* ---------- admin API (auth required inside each router) ----------
   analytics is mounted here even though its /collect endpoint is public:
   that one route opts out of auth itself, the rest require it. */

// The storefront's /api/public/bootstrap payload is cached in memory (it's
// expensive to build and every page load needs it). Any successful write
// through the admin API can change what shoppers see, so drop that cache
// on the way out — one place, rather than remembering it in all 19 write
// handlers. Reads and failed writes leave it alone.
app.use(['/api/products', '/api/categories', '/api/brands', '/api/inventory',
         '/api/coupons', '/api/settings', '/api/reviews', '/api/orders'], (req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
  const send = res.json.bind(res);
  res.json = (data) => {
    if (res.statusCode >= 400) return send(data);
    storefrontCache.invalidate();
    purgeStore().then(() => send(data)); // the CDN copy is gone before the dashboard says "saved"
    return res;
  };
  next();
});

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/brands', brandRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/overview', overviewRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/analytics', analyticsRoutes);

// locally (node server/server.js) this Express app also serves the static
// site and uploaded images directly. On Vercel, static files and /admin are
// served by the CDN per vercel.json, and only /api/* reaches this function —
// see api/index.js.
if (!process.env.VERCEL) {
  app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
  app.use('/admin', express.static(path.join(ROOT, 'admin')));
  app.get('/admin/*splat', (req, res) => res.sendFile(path.join(ROOT, 'admin', 'index.html')));
  app.use(express.static(ROOT, { index: 'index.html' }));
}

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: process.env.NODE_ENV === 'production' ? 'Something went wrong.' : err.message });
});

let schemaReady = null;
function ensureSchema() {
  if (!schemaReady) schemaReady = initSchema();
  return schemaReady;
}

// serverless entry point (Vercel): make sure the schema exists before the
// first request on a cold start, then hand off to the Express app
// On Vercel the schema already exists, and running it on every cold start
// woke the Neon database even for requests that never touch it. Set
// INIT_SCHEMA=1 in Vercel for one deploy after adding a new table.
const SKIP_SCHEMA = !!process.env.VERCEL && !process.env.INIT_SCHEMA;
async function handler(req, res) {
  if (!SKIP_SCHEMA) await ensureSchema();
  return app(req, res);
}

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  ensureSchema()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Wateen Perfumes server running: http://localhost:${PORT}`);
        console.log(`Admin dashboard:               http://localhost:${PORT}/admin`);
      });
    })
    .catch((err) => {
      console.error('Failed to initialize database schema:', err);
      process.exit(1);
    });
}

module.exports = { app, handler };
