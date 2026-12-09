import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(__dirname, 'data.json');
const FRONTEND_DIR = path.resolve(__dirname, '../frontend');
const PORT = Number(process.env.PORT || 5000);
const JWT_SECRET = process.env.JWT_SECRET || 'local-development-secret-change-before-deploy';
const app = express();
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.use(express.json({ limit: '30kb' }));

async function readDb() {
  try { return JSON.parse(await readFile(DATA_FILE, 'utf8')); }
  catch (e) { if (e.code !== 'ENOENT') throw e; return { users: [], tables: [], reservations: [] }; }
}
async function saveDb(db) {
  const temp = DATA_FILE + '.tmp';
  await writeFile(temp, JSON.stringify(db, null, 2) + '\n');
  await rename(temp, DATA_FILE);
}
function tokenFor(user) {
  return jwt.sign({ sub: user.id, role: user.role, email: user.email }, JWT_SECRET, { expiresIn: '8h' });
}
function authenticate(req, res, next) {
  const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return res.status(401).json({ error: 'Bearer token required' });
  try { req.auth = jwt.verify(token, JWT_SECRET); next(); }
  catch { return res.status(401).json({ error: 'Token invalid or expired' }); }
}
function adminOnly(req, res, next) {
  if (req.auth?.role !== 'admin') return res.status(403).json({ error: 'Administrator access required' });
  next();
}
const publicUser = ({ id, name, email, role }) => ({ id, name, email, role });

app.get('/api/health', (_req, res) => res.json({ status: 'ok', storage: 'data.json' }));
app.post('/api/auth/register', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!name || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8)
      return res.status(400).json({ error: 'name, valid email, and password (8+ characters) are required' });
    const db = await readDb();
    if (db.users.some(u => u.email === email)) return res.status(409).json({ error: 'Email already registered' });
    const user = { id: randomUUID(), name, email, passwordHash: await bcrypt.hash(password, 12), role: 'customer', createdAt: new Date().toISOString() };
    db.users.push(user); await saveDb(db);
    res.status(201).json({ user: publicUser(user), token: tokenFor(user) });
  } catch (e) { next(e); }
});
app.post('/api/auth/login', async (req, res, next) => {
  try {
    const db = await readDb();
    const email = String(req.body.email || '').trim().toLowerCase();
    const user = db.users.find(u => u.email === email);
    if (!user || !await bcrypt.compare(String(req.body.password || ''), user.passwordHash))
      return res.status(401).json({ error: 'Invalid email or password' });
    res.json({ user: publicUser(user), token: tokenFor(user) });
  } catch (e) { next(e); }
});
app.post('/api/admin/login', async (req, res, next) => {
  try {
    const db = await readDb();
    const email = String(req.body.email || '').trim().toLowerCase();
    const user = db.users.find(u => u.email === email && u.role === 'admin');
    if (!user || !await bcrypt.compare(String(req.body.password || ''), user.passwordHash))
      return res.status(401).json({ error: 'Invalid administrator credentials' });
    res.json({ user: publicUser(user), token: tokenFor(user) });
  } catch (e) { next(e); }
});
app.get('/api/auth/me', authenticate, async (req, res, next) => {
  try { const db = await readDb(); const user = db.users.find(u => u.id === req.auth.sub); user ? res.json({ user: publicUser(user) }) : res.status(404).json({ error: 'User not found' }); }
  catch (e) { next(e); }
});
app.get('/api/tables', async (_req, res, next) => {
  try { const db = await readDb(); res.json(db.tables.filter(t => t.active)); }
  catch (e) { next(e); }
});
app.post('/api/reservations', authenticate, async (req, res, next) => {
  try {
    const { tableId, date, time, guests, occasion = '' } = req.body;
    const db = await readDb();
    const table = db.tables.find(t => t.id === tableId && t.active);
    const count = Number(guests);
    if (!table || !/^\d{4}-\d{2}-\d{2}$/.test(String(date)) || !time || !Number.isInteger(count) || count < 1 || count > table.capacity)
      return res.status(400).json({ error: 'Valid tableId, date, time, and guest count within table capacity are required' });
    const reservation = { id: randomUUID(), userId: req.auth.sub, tableId, tableName: table.name, date, time, guests: count, occasion: String(occasion).slice(0, 120), status: 'confirmed', createdAt: new Date().toISOString() };
    db.reservations.unshift(reservation); await saveDb(db); res.status(201).json({ reservation });
  } catch (e) { next(e); }
});
app.get('/api/reservations/mine', authenticate, async (req, res, next) => {
  try { const db = await readDb(); res.json(db.reservations.filter(r => r.userId === req.auth.sub)); }
  catch (e) { next(e); }
});
app.delete('/api/reservations/:id', authenticate, async (req, res, next) => {
  try {
    const db = await readDb(); const r = db.reservations.find(x => x.id === req.params.id);
    if (!r) return res.status(404).json({ error: 'Reservation not found' });
    if (r.userId !== req.auth.sub && req.auth.role !== 'admin') return res.status(403).json({ error: 'You can only cancel your own reservation' });
    db.reservations = db.reservations.filter(x => x.id !== r.id); await saveDb(db); res.json({ message: 'Reservation deleted', id: r.id });
  } catch (e) { next(e); }
});
app.patch('/api/reservations/:id', authenticate, async (req, res, next) => {
  try {
    const db = await readDb(); const r = db.reservations.find(x => x.id === req.params.id);
    if (!r) return res.status(404).json({ error: 'Reservation not found' });
    if (r.userId !== req.auth.sub && req.auth.role !== 'admin') return res.status(403).json({ error: 'You can only update your own reservation' });
    if (req.body.date !== undefined) { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(req.body.date))) return res.status(400).json({ error: 'date must use YYYY-MM-DD' }); r.date = req.body.date; }
    if (req.body.time !== undefined) r.time = String(req.body.time);
    if (req.body.guests !== undefined) {
      const table = db.tables.find(t => t.id === r.tableId && t.active), count = Number(req.body.guests);
      if (!table || !Number.isInteger(count) || count < 1 || count > table.capacity) return res.status(400).json({ error: 'guest count must fit the active table capacity' });
      r.guests = count;
    }
    if (req.body.occasion !== undefined) r.occasion = String(req.body.occasion).slice(0, 120);
    if (req.body.status !== undefined && req.auth.role === 'admin') r.status = String(req.body.status);
    r.updatedAt = new Date().toISOString(); await saveDb(db); res.json({ reservation: r });
  } catch (e) { next(e); }
});
app.get('/api/admin/reservations', authenticate, adminOnly, async (_req, res, next) => {
  try { const db = await readDb(); res.json(db.reservations.map(r => ({ ...r, user: db.users.find(u => u.id === r.userId)?.name || 'Unknown' }))); }
  catch (e) { next(e); }
});
app.get('/api/admin/tables', authenticate, adminOnly, async (_req, res, next) => {
  try { const db = await readDb(); res.json(db.tables); }
  catch (e) { next(e); }
});
app.post('/api/admin/tables', authenticate, adminOnly, async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim(), capacity = Number(req.body.capacity);
    if (!name || !Number.isInteger(capacity) || capacity < 1 || capacity > 20) return res.status(400).json({ error: 'name and capacity (1–20) are required' });
    const db = await readDb(); const table = { id: randomUUID(), name, capacity, active: true }; db.tables.push(table); await saveDb(db); res.status(201).json({ table });
  } catch (e) { next(e); }
});
app.patch('/api/admin/tables/:id', authenticate, adminOnly, async (req, res, next) => {
  try {
    const db = await readDb(), table = db.tables.find(t => t.id === req.params.id);
    if (!table) return res.status(404).json({ error: 'Table not found' });
    if (req.body.name !== undefined) table.name = String(req.body.name).trim();
    if (req.body.capacity !== undefined) { const c = Number(req.body.capacity); if (!Number.isInteger(c) || c < 1 || c > 20) return res.status(400).json({ error: 'capacity must be 1–20' }); table.capacity = c; }
    if (req.body.active !== undefined) table.active = Boolean(req.body.active);
    await saveDb(db); res.json({ table });
  } catch (e) { next(e); }
});
app.delete('/api/admin/tables/:id', authenticate, adminOnly, async (req, res, next) => {
  try { const db = await readDb(), n = db.tables.length; db.tables = db.tables.filter(t => t.id !== req.params.id); if (n === db.tables.length) return res.status(404).json({ error: 'Table not found' }); await saveDb(db); res.json({ message: 'Table deleted' }); }
  catch (e) { next(e); }
});

app.get('/admin/login', (_req, res) => res.sendFile(path.join(FRONTEND_DIR, 'admin-login.html')));
app.get('/', (_req, res) => res.sendFile(path.join(FRONTEND_DIR, 'index.html')));
app.get('/app.js', (_req, res) => res.sendFile(path.join(FRONTEND_DIR, 'app.js')));
app.use((err, _req, res, _next) => { console.error(err); res.status(500).json({ error: 'Internal server error' }); });

async function bootstrap() {
  if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || !process.env.ADMIN_PASSWORD)) {
    throw new Error('Production requires JWT_SECRET and ADMIN_PASSWORD environment variables');
  }
  const db = await readDb();
  if (!db.tables.length) db.tables = [
    { id: 'table-window-01', name: 'Window Table 01', capacity: 2, active: true },
    { id: 'table-dining-02', name: 'Dining Room Table 02', capacity: 4, active: true },
    { id: 'table-patio-03', name: 'Patio Table 03', capacity: 6, active: true }
  ];
  if (!db.users.some(u => u.email === 'admin@thegoodtable.com')) db.users.push({
    id: randomUUID(), name: 'Restaurant Admin', email: 'admin@thegoodtable.com',
    passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD || 'Admin123!', 12), role: 'admin', createdAt: new Date().toISOString()
  });
  await saveDb(db);
  app.listen(PORT, '0.0.0.0', () => console.log(`Good Table API running at http://localhost:${PORT} (JSON: ${DATA_FILE})`));
}
bootstrap().catch(err => { console.error('Could not initialize JSON database', err); process.exit(1); });
