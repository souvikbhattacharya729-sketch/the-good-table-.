# API

All responses are JSON. Protected routes require `Authorization: Bearer <token>`.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | Create customer account and receive token |
| POST | `/api/auth/login` | Public | Sign in |
| GET | `/api/auth/me` | Signed in | Current account |
| GET | `/api/tables?date=YYYY-MM-DD&timeSlot=19:00` | Public | List tables and slot availability |
| POST, PUT, DELETE | `/api/tables` | Admin | Manage tables |
| POST | `/api/reservations` | Customer | Book a table |
| GET | `/api/reservations/my` | Customer | Own reservations |
| GET | `/api/reservations` | Admin | All reservations |
| PATCH | `/api/reservations/:id/status` | Admin; owner may cancel | Update status |
| DELETE | `/api/reservations/:id` | Admin | Remove reservation |

To issue an admin account locally, temporarily set `ALLOW_ADMIN_REGISTRATION=true` in the backend and `VITE_ALLOW_ADMIN_REGISTRATION=true` in the frontend. Restart both, register the admin, and switch both flags off afterwards. Never leave administrator registration enabled on a public deployment.

## Endpoint checks

Start MongoDB and the API, temporarily enable admin registration, then run `npm --prefix backend run smoke`. The script uses a throwaway email and table number, removes the test table and reservation, and checks the role rules, validation, conflict handling, and all CRUD endpoints. Use a disposable database for the smoke run.
