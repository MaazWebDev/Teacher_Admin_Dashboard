# FC Computer Collegiate — Teacher Availability Dashboard

A full-stack role-based dashboard for managing teacher class schedules.

- **Backend:** Node.js + Express + MongoDB (Mongoose) + JWT auth
- **Frontend:** Static HTML/JS + Tailwind CSS (CDN) — no build step required

```
teacher-dashboard/
├── backend/
│   ├── config/db.js
│   ├── models/User.js
│   ├── models/Schedule.js
│   ├── middleware/auth.js
│   ├── middleware/errorHandler.js
│   ├── routes/authRoutes.js
│   ├── routes/teacherRoutes.js
│   ├── routes/adminRoutes.js
│   ├── utils/generateToken.js
│   ├── utils/seed.js
│   ├── server.js
│   ├── package.json
│   └── .env.example
└── frontend/
    ├── login.html
    ├── teacher-dashboard.html
    ├── admin-dashboard.html
    └── js/
        ├── api.js
        ├── login.js
        ├── teacher.js
        └── admin.js
```

## 1. Prerequisites

- Node.js 18+ and npm
- A running MongoDB instance — either:
  - Local: `mongod` running on `127.0.0.1:27017`, or
  - A free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster (get its connection string)

## 2. Backend setup

```bash
cd backend
npm install
cp .env.example .env
```

Seed an initial admin account and a sample teacher/schedule:

```bash
npm run seed
```

This prints login credentials to the console, e.g.:
- Admin: `admin@fccomputercollegiate.edu` / `Admin@123`
- Teacher: `sarah.khan@fccomputercollegiate.edu` / `Teacher@123`

**Change both passwords after your first login in a real deployment.**

Start the API:

```bash
npm start
npm run dev 
```

The API runs at `http://localhost:5000/api`. Check `GET /api/health` to confirm it's up.

## 3. Frontend setup

The frontend is plain static files — no build step. Two easy ways to serve it:

**Option A — VS Code Live Server extension**
Open the `frontend/` folder in VS Code, right-click `login.html` → "Open with Live Server" (typically `http://127.0.0.1:5500`).

**Option B — any static file server**
```bash
cd frontend
npx serve -l 5500
```

Then open `http://localhost:5500/login.html`.


## 4. Using the app

1. Go to `login.html` and sign in as the seeded admin.
2. As admin: use **+ New Time Slot** to assign time slots to teachers, and use the filter bar to search by teacher name, course, or status.
3. Log out and sign in as the seeded teacher to see the teacher view: only that teacher's slots are visible, and each can be edited (course name, section, topic, duration, expected completion month) but never deleted.
4. To onboard real teachers, use the admin account to call `POST /api/auth/register` (see below) — there's no public self-signup by design, since accounts are institute-managed.

## 5. Creating additional users (admin-only endpoint)

```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <ADMIN_JWT_TOKEN>" \
  -d '{
    "name": "New Teacher",
    "email": "new.teacher@fccomputercollegiate.edu",
    "password": "TempPass123",
    "role": "teacher",
    "department": "Mathematics"
  }'
```

## 6. API reference

| Method | Route | Role | Description |
|---|---|---|---|
| POST | `/api/auth/login` | Public | Log in, returns JWT + user |
| GET | `/api/auth/me` | Any authenticated | Get current user profile |
| POST | `/api/auth/register` | Admin | Create a teacher/admin account |
| GET | `/api/teacher/schedules` | Teacher | List own schedule slots (optional `?status=`) |
| PUT | `/api/teacher/schedules/:id` | Teacher | Edit class details on an owned slot only |
| GET | `/api/admin/teachers` | Admin | List all teachers |
| GET | `/api/admin/schedules` | Admin | List all slots (`?teacherName=&course=&status=&day=&teacher=`) |
| POST | `/api/admin/schedules` | Admin | Create a new time slot |
| PUT | `/api/admin/schedules/:id` | Admin | Update any field on any slot |
| DELETE | `/api/admin/schedules/:id` | Admin | Delete a slot |

Authorization enforcement lives in two layers:
1. `middleware/auth.js` — `verifyToken` (valid JWT required) + `authorizeRoles('admin'|'teacher')` (route-level role gate).
2. Inside `teacherRoutes.js` — an explicit ownership check (`schedule.teacher === req.user._id`) and a field whitelist, so a teacher can never delete a slot or edit another teacher's data even by crafting a raw request.

## 7. Deployment notes

- **Backend:** deploy to any Node host (Render, Railway, Fly.io, a VPS, etc.). Set the same environment variables as `.env`. Use a managed MongoDB (Atlas) in production rather than a local `mongod`.
- **Frontend:** since it's static files, deploy to Netlify, Vercel (static), GitHub Pages, or any CDN/static bucket. Update `API_BASE_URL` in `frontend/js/api.js` to your deployed backend URL before deploying.
- **CORS:** update `CLIENT_ORIGIN` in the backend `.env` to your deployed frontend's exact origin(s).
- **Secrets:** never commit `.env`; rotate `JWT_SECRET` if it's ever exposed.
- **HTTPS:** serve both frontend and backend over HTTPS in production — JWTs sent over plain HTTP can be intercepted.

## 8. Design & permission model summary

- **Teachers:** read-only on structure (day/time/who), read-write on their own class *content* fields only. No delete capability anywhere in their API surface — the teacher router simply doesn't expose a DELETE route.
- **Admins:** full CRUD across every teacher's schedule, plus teacher-name/course/status filtering and account creation.
- **Status derivation:** a slot's `status` (`Active` vs `No Class`) is computed automatically from whether `courseName` is set — you never set status directly, so the UI badge can't drift out of sync with the actual class data.
