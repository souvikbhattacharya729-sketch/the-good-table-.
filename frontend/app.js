const staticDemo = location.hostname.endsWith('github.io');
const API_BASE = location.port === '5173' ? 'http://localhost:5001' : '';
const tables = [
  { n: 1, id: 'table-window-01', c: 2, a: 'Window' },
  { n: 2, id: 'table-dining-02', c: 4, a: 'Dining room' },
  { n: 3, id: 'table-patio-03', c: 6, a: 'Patio' }
];
let guests = 2, selected = null, register = false;
const today = new Date().toISOString().slice(0, 10);
const dateInput = document.getElementById('date');
dateInput.min = today;
dateInput.value = today;

function token() { return localStorage.getItem('good-table-token'); }
async function api(path, options = {}) {
  const response = await fetch(API_BASE + path, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token() ? { Authorization: `Bearer ${token()}` } : {}),
      ...options.headers
    }
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `Request failed (${response.status})`);
  return payload;
}
function changeGuests(amount) {
  guests = Math.min(8, Math.max(1, guests + amount));
  document.getElementById('guests').textContent = guests;
  render();
}
function render() {
  const matches = tables.filter(table => table.c >= guests);
  document.getElementById('count').textContent = matches.length;
  document.getElementById('dateLabel').textContent =
    new Date(`${dateInput.value}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }) +
    ` · ${document.getElementById('time').value} · ${guests} guests`;
  document.getElementById('grid').innerHTML = matches.map(table => `
    <article class="card ${selected === table.n ? 'selected' : ''}">
      <div class="art"><div class="circle"></div><small>${table.c} seats</small></div>
      <div class="info"><div class="meta"><span>${table.a}</span><span class="avail">● Available</span></div>
        <h3>Table ${String(table.n).padStart(2, '0')}</h3><p>Comfortable for up to ${table.c} guests</p>
        <button class="choose" onclick="selectTable(${table.n})">${selected === table.n ? 'Selected' : 'Choose this table'} →</button>
      </div>
    </article>`).join('') || '<div class="empty">No tables fit that party size. Try fewer guests.</div>';
  document.getElementById('confirm').style.display = selected ? 'block' : 'none';
}
function searchTables(event) {
  event.preventDefault(); selected = null; render();
  document.getElementById('tables').scrollIntoView({ behavior: 'smooth' });
}
function selectTable(number) { selected = selected === number ? null : number; render(); }
function toast(message) {
  const el = document.getElementById('toast'); el.textContent = message; el.classList.add('on');
  setTimeout(() => el.classList.remove('on'), 3200);
}
function openAuth() { document.getElementById('modal').classList.add('show'); }
function closeAuth() { document.getElementById('modal').classList.remove('show'); }
function toggleAuth() {
  register = !register;
  document.getElementById('authTitle').textContent = register ? 'Come on in.' : 'Welcome back.';
  document.getElementById('authIntro').textContent = register ? 'Make an account and we’ll save your seat.' : 'Sign in to find your next favorite evening.';
  document.getElementById('nameField').style.display = register ? 'block' : 'none';
  document.getElementById('name').required = register;
  document.getElementById('authButton').textContent = register ? 'Create account →' : 'Sign in →';
  document.getElementById('switchText').textContent = register ? 'Already have an account?' : 'New around here?';
  document.getElementById('switchButton').textContent = register ? 'Sign in' : 'Create an account';
}
async function auth(event) {
  event.preventDefault();
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const body = register
    ? { name: document.getElementById('name').value.trim(), email, password }
    : { email, password };
  try {
    let data;
    if (staticDemo) {
      const users = JSON.parse(localStorage.getItem('good-table-demo-users') || '[]');
      let user = users.find(item => item.email.toLowerCase() === email.toLowerCase());
      if (register) {
        if (user) throw new Error('Email already registered in this browser');
        user = { id: crypto.randomUUID(), name: body.name, email, role: 'customer' };
        users.push(user); localStorage.setItem('good-table-demo-users', JSON.stringify(users));
      } else if (!user) throw new Error('Create a preview account in this browser first');
      data = { user: { id: user.id, name: user.name, email: user.email, role: 'customer' }, token: 'browser-demo' };
    } else {
      data = await api(register ? '/api/auth/register' : '/api/auth/login', { method: 'POST', body: JSON.stringify(body) });
    }
    localStorage.setItem('good-table-token', data.token);
    localStorage.setItem('good-table-user', JSON.stringify(data.user));
    closeAuth(); toast(staticDemo ? `Demo mode: welcome, ${data.user.name}.` : `Welcome, ${data.user.name}!`);
  } catch (error) { toast(error.message); }
}
async function book() {
  if (!token()) { openAuth(); toast('Sign in or create an account to reserve.'); return; }
  const table = tables.find(item => item.n === selected);
  if (!table) return;
  try {
    const reservation = {
      id: crypto.randomUUID(), tableId: table.id, tableName: `${table.a} Table ${String(table.n).padStart(2, '0')}`,
      date: dateInput.value, time: document.getElementById('time').value, guests,
      occasion: document.getElementById('occasion').value, status: 'confirmed',
      user: JSON.parse(localStorage.getItem('good-table-user')).name
    };
    if (staticDemo) {
      const bookings = JSON.parse(localStorage.getItem('good-table-demo-bookings') || '[]');
      bookings.unshift(reservation); localStorage.setItem('good-table-demo-bookings', JSON.stringify(bookings));
    } else {
      await api('/api/reservations', { method: 'POST', body: JSON.stringify({
        tableId: table.id, date: reservation.date, time: reservation.time, guests, occasion: reservation.occasion
      }) });
    }
    selected = null; render(); toast(staticDemo ? 'Demo only: this reservation is saved in this browser.' : 'Your reservation is saved. See you soon!');
  } catch (error) { if (error.message.includes('token')) localStorage.removeItem('good-table-token'); toast(error.message); }
}
async function showBookings() {
  if (!token()) { openAuth(); toast('Sign in to view your reservations.'); return; }
  try {
    const items = staticDemo
      ? JSON.parse(localStorage.getItem('good-table-demo-bookings') || '[]')
      : await api('/api/reservations/mine');
    alert(items.length ? items.map(item => `${item.date} · ${item.time} · ${item.tableName || `Table ${String(item.tableId).padStart(2, '0')}`} · ${item.guests} guests · ${item.status}`).join('\n') : 'No bookings yet. Reserve a table and your plans will appear here.');
  } catch (error) { toast(error.message); }
}
render();
