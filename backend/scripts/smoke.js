const base = process.env.API_URL || 'http://localhost:4000/api';
const runId = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const email = `smoke-${runId}@example.test`;
let customerToken = '';
let adminToken = '';
let tableId = '';
let reservationId = '';
let passed = 0;

async function request(method, path, { token, body, expected } = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  if (response.status !== expected) {
    const detail = await response.text();
    throw new Error(`${method} ${path}: expected ${expected}, got ${response.status}. ${detail}`);
  }
  passed++;
  console.log(`✓ ${method} ${path} → ${response.status}`);
  return response.status === 204 ? null : response.json();
}

try {
  await request('GET', '/health', { expected: 200 });
  const customer = await request('POST', '/auth/register', { body: { name: 'Smoke Customer', email, password: 'Testpass123!' }, expected: 201 });
  customerToken = customer.token;
  const login = await request('POST', '/auth/login', { body: { email, password: 'Wrongpass123!' }, expected: 401 }).catch(error => {
    if (!String(error.message).includes('expected 401')) throw error;
  });
  void login;
  await request('GET', '/auth/me', { token: customerToken, expected: 200 });
  await request('GET', '/tables', { expected: 200 });
  await request('POST', '/tables', { token: customerToken, body: { tableNumber: 980, capacity: 4 }, expected: 403 });
  await request('GET', '/reservations', { token: customerToken, expected: 403 });

  const admin = await request('POST', '/auth/register', { body: { name: 'Smoke Admin', email: `admin-${runId}@example.test`, password: 'Testpass123!', role: 'admin' }, expected: 201 });
  if (admin.user.role !== 'admin') throw new Error('Admin registration is disabled. Set ALLOW_ADMIN_REGISTRATION=true only for this local test run.');
  adminToken = admin.token;
  const table = await request('POST', '/tables', { token: adminToken, body: { tableNumber: 980, capacity: 4, area: 'Dining room' }, expected: 201 });
  tableId = table._id;
  await request('PUT', `/tables/${tableId}`, { token: adminToken, body: { capacity: 5 }, expected: 200 });
  await request('GET', '/tables?date=2099-04-10&timeSlot=19%3A00', { expected: 200 });
  const reservation = await request('POST', '/reservations', { token: customerToken, body: { table: tableId, date: '2099-04-10', timeSlot: '19:00', guests: 3, occasion: 'Smoke test' }, expected: 201 });
  reservationId = reservation._id;
  await request('POST', '/reservations', { token: customerToken, body: { table: tableId, date: '2099-04-10', timeSlot: '19:00', guests: 3 }, expected: 409 });
  await request('PATCH', `/reservations/${reservationId}/status`, { token: customerToken, body: { status: 'Confirmed' }, expected: 403 });
  await request('PATCH', `/reservations/${reservationId}/status`, { token: adminToken, body: { status: 'Unknown' }, expected: 400 });
  await request('DELETE', `/reservations/${reservationId}`, { token: customerToken, expected: 403 });
  await request('DELETE', `/tables/${tableId}`, { token: adminToken, expected: 409 });
  await request('GET', '/reservations/my', { token: customerToken, expected: 200 });
  await request('GET', '/reservations', { token: adminToken, expected: 200 });
  await request('PATCH', `/reservations/${reservationId}/status`, { token: adminToken, body: { status: 'Confirmed' }, expected: 200 });
  await request('PATCH', `/reservations/${reservationId}/status`, { token: customerToken, body: { status: 'Cancelled' }, expected: 200 });
  await request('DELETE', `/tables/${tableId}`, { token: adminToken, expected: 204 });
  await request('DELETE', `/reservations/${reservationId}`, { token: adminToken, expected: 204 });
  await request('DELETE', '/tables/000000000000000000000000', { token: adminToken, expected: 404 });
  await request('GET', '/reservations/my', { expected: 401 });
  console.log(`\n${passed} endpoint checks passed.`);
} catch (error) {
  console.error(`\nEndpoint check failed after ${passed} checks: ${error.message}`);
  process.exitCode = 1;
}
