# Restaurant Reservation System

MERN implementation of the question paper: customer registration/login, table browsing and reservations, plus admin table and reservation management.

## Run locally

1. Install Node.js 20+ and MongoDB (local or Atlas).
2. Copy `backend/.env.example` to `backend/.env` and set `MONGO_URI` and a long `JWT_SECRET`. The frontend uses the Vite proxy for local API requests.
3. Run `npm install`, then `npm run dev`.
4. Open http://localhost:5173. Register a customer normally. To create an admin, temporarily set `ALLOW_ADMIN_REGISTRATION=true` in the backend environment and `VITE_ALLOW_ADMIN_REGISTRATION=true` in `frontend/.env`, restart both services, and choose Admin during registration. Turn both flags off after creating the admin.

The API is at http://localhost:4000/api. See `backend/README.md` for endpoints and the smoke check.

## Deployment

`render.yaml` defines the React static site and Express API. Create a MongoDB Atlas database first, then connect this repository to Render as a Blueprint. Render will ask for `MONGO_URI`; use the Atlas connection string and allow network access from Render in Atlas. Render generates `JWT_SECRET` and wires the frontend/backend URLs. After the first deploy, create an admin account by temporarily enabling `ALLOW_ADMIN_REGISTRATION` on the API and `VITE_ALLOW_ADMIN_REGISTRATION=true` on the static site, registering the admin, and then turning both flags off. Do not leave admin registration enabled.

Render's free web services may sleep when idle. The first API request after idle can take longer. Deployment requires an authenticated GitHub account and a MongoDB Atlas connection string; neither secret belongs in this repository.
