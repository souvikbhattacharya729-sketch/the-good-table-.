# The Good Table API

Full-stack restaurant reservation project. The customer site lives in `frontend/`; the Express API, authentication, and JSON-file database live in `backend/`.

## Start it

```sh
cd backend
npm install
PORT=5001 JWT_SECRET=replace-this-local-secret ADMIN_PASSWORD='Admin123!' npm start
```

Open the UI at `http://localhost:5001/`. The private staff sign-in page is `http://localhost:5001/admin/login` and is intentionally not linked from the customer home page. Health check: `GET http://localhost:5001/api/health`.

Customer registration/login and reservations from the home page now use the Express API, so the staff portal reads the same reservations from `data.json`. Use the same `localhost:5001` site for both customer and staff flows.

The first start seeds three tables and an administrator. Local demo login: `admin@thegoodtable.com` / `Admin123!`. Passwords are bcrypt hashed in `backend/data.json`; never use these demo defaults for a public deployment. Set a private `JWT_SECRET` and `ADMIN_PASSWORD` before starting.

## Postman

Set `baseUrl` to `http://localhost:5001`. For protected routes, use **Authorization → Bearer Token** with the JWT returned by login.

1. **Register customer** — `POST {{baseUrl}}/api/auth/register`, raw JSON:

   ```json
   { "name": "Demo Guest", "email": "guest@example.com", "password": "GuestPass123!" }
   ```

2. **Admin login / get token** — `POST {{baseUrl}}/api/admin/login`, raw JSON:

   ```json
   { "email": "admin@thegoodtable.com", "password": "Admin123!" }
   ```

3. **List tables** — `GET {{baseUrl}}/api/tables` (no auth).

4. **Create reservation** — `POST {{baseUrl}}/api/reservations`, bearer token required; use the customer JWT and one of the returned table IDs:

   ```json
   { "tableId": "table-window-01", "date": "2026-12-20", "time": "19:00", "guests": 2, "occasion": "Birthday" }
   ```

5. **Admin list reservations** — `GET {{baseUrl}}/api/admin/reservations`, admin bearer token required.

Delete a reservation with `DELETE {{baseUrl}}/api/reservations/RESERVATION_ID` and the owner's token or an admin token. Customer tokens receive `403` on admin routes. `GET /api/reservations/mine` lists a customer's reservations.

## Routes

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `POST /api/admin/login` (admin credentials only)
- `GET /api/tables`
- `POST /api/reservations`, `GET /api/reservations/mine`, `PATCH /api/reservations/:id`, `DELETE /api/reservations/:id`
- Admin only: `GET /api/admin/reservations`, `GET /api/admin/tables`, `POST /api/admin/tables`, `PATCH /api/admin/tables/:id`, `DELETE /api/admin/tables/:id`

`backend/data.json` stores users (bcrypt password hashes), tables, and reservations. It is created on first server start and ignored by Git because it contains live user data. `backend/data.json.example` is the safe, empty database schema template tracked in Git.

## Folder layout

- `frontend/` — customer site and separate staff sign-in page
- `backend/` — Express REST API, JWT/RBAC middleware, and local JSON storage
- `.github/workflows/pages.yml` — publishes only the static customer frontend to GitHub Pages
- `render.yaml` — configures the backend as a Render Free web service
