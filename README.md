# MediCore — Hospital Management System

**Smarter Hospital Management, Better Patient Care.**

MediCore is a full-stack Hospital Management System covering patient registration, appointments, medical records, prescriptions, pharmacy inventory, laboratory workflows, ward/bed and admission management, billing and payments, reporting, notifications, and role-based administration.

---

## 1. Project Overview

MediCore models a real hospital's day-to-day operations end to end:

```
Receptionist registers patient → books appointment → Doctor records diagnosis
→ prescribes medicine / requests lab test → Lab enters result → Pharmacy dispenses
→ Billing creates invoice → Accountant records payment → Patient discharged (if admitted)
```

Every module is backed by PostgreSQL through Prisma — there is no mock or hardcoded data once the server is running.

## 2. Features

- JWT authentication with bcrypt password hashing and 7-role RBAC (`SUPER_ADMIN`, `ADMIN`, `DOCTOR`, `NURSE`, `PHARMACIST`, `LAB_TECHNICIAN`, `ACCOUNTANT`)
- Patients, Doctors, Nurses, Departments — full CRUD with search, filter, sort, pagination
- Appointments with doctor/time conflict detection and both table and day-view calendars
- Medical records and multi-item prescriptions with a printable prescription view
- Pharmacy inventory with transactional dispense/restock, automatic low-stock and expiry detection
- Laboratory test catalog, request/result workflow, printable lab reports
- Visual ward/bed occupancy board with transactional admit / transfer / discharge (bed status changes atomically with the admission record)
- Billing with itemized invoices, automatic subtotal/discount/tax/total calculation, and payments that atomically recompute paid/due/status — with a printable invoice
- Dashboard and Reports with real Chart.js visualizations sourced entirely from the database
- In-app notifications (appointments, lab results, low stock, admissions, payments) and a system-wide audit log
- Responsive UI (desktop sidebar / mobile collapsible nav) with consistent modals, toasts, loading and empty states

## 3. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, vanilla JavaScript, Chart.js |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| ORM | Prisma |
| Auth | JWT + bcryptjs |
| Validation | express-validator |

## 4. Architecture

```
Browser (client/) ──HTTP/JSON──▶ Express API (server/src) ──Prisma──▶ PostgreSQL
```

- `client/` is served as static files (any static file server works — no build step, no bundler).
- `server/` exposes a REST API under `/api`, organized as `routes → controllers → services`, with `middleware/` for auth, RBAC, validation, and centralized error handling.
- All cross-record consistency (bed occupancy on admit/discharge, stock on dispense, invoice totals on payment) is done inside Prisma `$transaction` blocks so the database is never left in a partial state.

## 5. Folder Structure

```
medicore/
├── client/
│   ├── index.html            # redirects to login or dashboard based on session
│   ├── pages/                # one HTML file per screen
│   ├── css/                  # style, auth, dashboard, tables, forms, modal, responsive
│   ├── js/                   # config, api, auth, components + one file per page
│   └── assets/
├── server/
│   ├── src/
│   │   ├── server.js / app.js
│   │   ├── config/           # env.js, prisma.js
│   │   ├── middleware/       # auth, role, validation, error handling
│   │   ├── routes/           # one router per resource
│   │   ├── controllers/      # thin req/res handlers
│   │   ├── services/         # Prisma queries + business logic
│   │   └── utils/            # ApiError, apiResponse, asyncHandler, codeGenerator
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── seed.js
│   ├── .env / .env.example
│   └── package.json
├── package.json               # root convenience scripts
└── README.md
```

## 6. Database Setup

MediCore expects a PostgreSQL 13+ server. Create a database and a role for the app (adjust names/passwords as you like):

```sql
CREATE ROLE medicore_app LOGIN PASSWORD 'your_password' CREATEDB;
CREATE DATABASE medicore OWNER medicore_app;
GRANT ALL PRIVILEGES ON DATABASE medicore TO medicore_app;
```

(`CREATEDB` is only needed so `prisma migrate dev` can create its temporary shadow database in local development.)

## 7. Environment Variables

Copy `server/.env.example` to `server/.env` and fill in your own values:

```env
DATABASE_URL="postgresql://medicore_app:your_password@127.0.0.1:5432/medicore?schema=public"
JWT_SECRET="a-long-random-string"
JWT_EXPIRES_IN="8h"
PORT=5000
NODE_ENV=development
CLIENT_ORIGIN="http://localhost:5500,http://127.0.0.1:5500"
```

`server/.env` is git-ignored — never commit real secrets.

## 8. Installation

```bash
# from the project root
npm install --prefix server
```

## 9. Running the Project

Two processes run side by side: the API server and a static file server for the client.

```bash
# Terminal 1 — API (http://localhost:5000)
npm run dev

# Terminal 2 — Frontend (http://localhost:5500)
npm run client
```

Then open **http://localhost:5500/pages/login.html**.

> The frontend's API base URL is set in `client/js/config.js` (`MEDICORE_CONFIG.API_BASE_URL`). Update it if you run the API on a different host/port.

## 10. Prisma Commands

Run from `server/` (or via the root scripts below):

```bash
npx prisma generate        # regenerate the Prisma Client
npx prisma migrate dev     # create/apply a migration in development
npx prisma migrate deploy  # apply migrations in production
npx prisma studio          # browse the database in a GUI
npx prisma migrate reset   # drop, recreate, migrate and reseed the database
```

> **Windows note:** stop the running API server before `prisma generate`/`migrate` — Windows locks the query engine DLL while the server holds it open, which causes an `EPERM` rename error if you regenerate the client while `npm run dev` is active.

## 11. Database Migration

The initial schema is already defined in `server/prisma/schema.prisma` (23 models, 16 enums). To (re)apply it against a fresh database:

```bash
npm run db:migrate
```

## 12. Seed Data

```bash
npm run db:seed
```

This populates 7 departments, demo user accounts for every role, 5 doctors, 1 nurse, 12 patients, 4 wards with 21 beds, 12 medicines (including intentionally low-stock and near-expiry items), 8 lab tests, appointments, medical records, prescriptions, lab results, 2 admissions, invoices, payments, and notifications — so the dashboard and every list page are populated immediately.

## 13. Demo Accounts

All seeded accounts share the password **`Demo@123`**.

| Role | Email |
|---|---|
| Super Admin | superadmin@medicore.com |
| Admin / Receptionist | admin@medicore.com |
| Doctor | doctor@medicore.com (+ doctor2–5@medicore.com) |
| Nurse | nurse@medicore.com |
| Pharmacist | pharmacist@medicore.com |
| Lab Technician | lab@medicore.com |
| Accountant | accountant@medicore.com |

## 14. API Documentation

Base URL: `/api`. Every response follows `{ success, message, data }` (list endpoints also include `meta: { total, page, limit, totalPages }`). Errors follow `{ success: false, message }` with an appropriate HTTP status (`400/401/403/404/409/500`).

Unless noted, all endpoints require `Authorization: Bearer <token>`. **SUPER_ADMIN can access everything**; the roles listed are the *additional* roles allowed.

### Auth
| Method | Endpoint | Role | Body |
|---|---|---|---|
| POST | `/auth/login` | Public | `{ email, password }` |
| POST | `/auth/logout` | Any | — |
| GET | `/auth/me` | Any | — |
| POST | `/auth/change-password` | Any | `{ currentPassword, password }` |

### Users
| Method | Endpoint | Role |
|---|---|---|
| GET | `/users` | SUPER_ADMIN |
| GET/PUT/DELETE | `/users/:id` | SUPER_ADMIN |
| POST | `/users` | SUPER_ADMIN — `{ name, email, password, role, phone? }` |

### Patients
| Method | Endpoint | Role |
|---|---|---|
| GET | `/patients?search=&gender=&page=&limit=&sortBy=&sortOrder=` | Any |
| GET | `/patients/:id`, `/patients/:id/history` | Any |
| POST | `/patients` | ADMIN — `{ firstName, lastName, dateOfBirth, gender, bloodGroup?, phone?, email?, address?, emergencyContactName?, emergencyContactPhone? }` |
| PUT/DELETE | `/patients/:id` | ADMIN |

### Doctors / Nurses / Departments
| Method | Endpoint | Role |
|---|---|---|
| GET | `/doctors`, `/doctors/:id`, `/doctors/:id/dashboard` | Any |
| POST/PUT/DELETE | `/doctors[/:id]` | SUPER_ADMIN — create body: `{ firstName, lastName, email, password, specialization, licenseNumber, departmentId?, phone? }` |
| GET | `/nurses`, `/nurses/:id`, `/nurses/:id/assigned-patients` | Any |
| POST/PUT/DELETE | `/nurses[/:id]` | SUPER_ADMIN |
| GET | `/departments`, `/departments/:id` | Any |
| POST/PUT/DELETE | `/departments[/:id]` | SUPER_ADMIN |

### Appointments
| Method | Endpoint | Role |
|---|---|---|
| GET | `/appointments?date=&doctorId=&departmentId=&status=&search=` | Any |
| POST | `/appointments` | ADMIN, DOCTOR — `{ patientId, doctorId, departmentId, appointmentDate, appointmentTime, reason? }` (rejected with 409 on a doctor/time conflict) |
| PUT | `/appointments/:id` | ADMIN, DOCTOR |
| PATCH | `/appointments/:id/status` | ADMIN, DOCTOR — `{ status }` |
| DELETE | `/appointments/:id` | ADMIN |

### Medical Records & Prescriptions
| Method | Endpoint | Role |
|---|---|---|
| GET | `/medical-records`, `/medical-records/:id` | Any |
| POST/PUT | `/medical-records[/:id]` | DOCTOR — `{ patientId, doctorId, diagnosis, symptoms?, treatment?, notes?, appointmentId? }` |
| GET | `/prescriptions`, `/prescriptions/:id` | Any |
| POST | `/prescriptions` | DOCTOR — `{ patientId, doctorId, items: [{ medicineId, dosage, frequency, duration, quantity, instructions? }] }` |
| PATCH | `/prescriptions/:id/status` | DOCTOR, PHARMACIST |

### Pharmacy
| Method | Endpoint | Role |
|---|---|---|
| GET | `/medicines`, `/medicines/:id`, `/medicines/categories` | Any |
| POST/PUT/DELETE | `/medicines[/:id]` | PHARMACIST |
| GET | `/pharmacy/low-stock`, `/pharmacy/expired`, `/pharmacy/transactions` | Any |
| POST | `/pharmacy/dispense` | PHARMACIST — `{ medicineId, quantity, prescriptionItemId?, notes? }` (400 if quantity exceeds stock) |
| POST | `/pharmacy/restock` | PHARMACIST — `{ medicineId, quantity, notes? }` |

### Laboratory
| Method | Endpoint | Role |
|---|---|---|
| GET | `/laboratory/tests` | Any |
| POST/PUT/DELETE | `/laboratory/tests[/:id]` | LAB_TECHNICIAN |
| GET | `/laboratory/results`, `/laboratory/results/:id` | Any |
| POST | `/laboratory/results` | DOCTOR — `{ patientId, doctorId, laboratoryTestId, appointmentId? }` |
| PUT | `/laboratory/results/:id` | LAB_TECHNICIAN — `{ status, result?, remarks? }` |

### Wards, Beds & Admissions
| Method | Endpoint | Role |
|---|---|---|
| GET | `/wards`, `/wards/:id`, `/beds` | Any |
| POST/PUT/DELETE | `/wards[/:id]`, `/beds[/:id]` | SUPER_ADMIN |
| PATCH | `/beds/:id/status` | SUPER_ADMIN, ADMIN, NURSE — `{ status }` (cannot set OCCUPIED directly — only via admission) |
| GET | `/admissions`, `/admissions/:id` | Any |
| POST | `/admissions` | ADMIN, DOCTOR — `{ patientId, doctorId, wardId, bedId, reason? }` (409 if bed isn't available) |
| PUT | `/admissions/:id` | ADMIN, DOCTOR — transfer: `{ wardId, bedId }` |
| PATCH | `/admissions/:id/discharge` | ADMIN, DOCTOR |
| POST | `/admissions/:id/nursing-notes` | NURSE — `{ bloodPressure?, temperature?, pulse?, respirationRate?, note? }` |

### Billing & Payments
| Method | Endpoint | Role |
|---|---|---|
| GET | `/invoices`, `/invoices/:id` | Any |
| POST | `/invoices` | ADMIN, ACCOUNTANT — `{ patientId, items: [{ itemType, description, quantity, unitPrice }], discount?, tax? }` |
| PUT | `/invoices/:id` | ADMIN, ACCOUNTANT — `{ discount?, tax? }` |
| PATCH | `/invoices/:id/status` | ADMIN, ACCOUNTANT |
| GET | `/payments`, `/payments/:id` | Any |
| POST | `/payments` | ADMIN, ACCOUNTANT — `{ invoiceId, amount, paymentMethod, transactionReference? }` (400 if amount exceeds the due balance; automatically recalculates the invoice) |

### Notifications, Reports & Audit Logs
| Method | Endpoint | Role |
|---|---|---|
| GET | `/notifications` | Any (own notifications) |
| PATCH | `/notifications/:id/read`, `/notifications/read-all` | Any |
| GET | `/reports/dashboard`, `/reports/patients`, `/reports/appointments`, `/reports/revenue`, `/reports/bed-occupancy`, `/reports/pharmacy`, `/reports/laboratory` | Any (`?range=today\|week\|month` or `?startDate=&endDate=`) |
| GET | `/audit-logs` | SUPER_ADMIN |

## 15. User Roles

| Role | Can do |
|---|---|
| **SUPER_ADMIN** | Everything — users, roles, departments, doctors, nurses, pharmacy, lab, billing, wards/beds, reports, settings |
| **ADMIN** (receptionist duties) | Register/manage patients, book/manage appointments & admissions, manage beds, create invoices, record payments |
| **DOCTOR** | View own appointments and patients, create medical records/prescriptions/lab requests, view lab results |
| **NURSE** | View assigned patients/admissions, record vitals & nursing notes, view ward/bed status |
| **PHARMACIST** | Manage medicines, stock, dispensing, view prescriptions |
| **LAB_TECHNICIAN** | View test requests, update status, enter results |
| **ACCOUNTANT** | View/create invoices, record payments, view financial reports |

Backend authorization is enforced independent of the UI — even if a page is reached directly by URL, unauthorized API calls are rejected with `403`.

## 16. Testing

No automated test suite is included; the workflows below were manually/browser-verified during development:

- Auth: valid/invalid login, logout, unauthorized API access (401/403)
- Patients/Doctors/Departments: create, read, update, delete, search, pagination
- Appointments: create, update, cancel, **conflict prevention** (double-booking the same doctor/slot returns 409)
- Admissions: admit (bed → OCCUPIED), transfer, discharge (bed → AVAILABLE) — all transactional
- Pharmacy: add medicine, dispense (stock decrements, transaction logged), **negative-stock prevention**, low-stock/expiry detection
- Laboratory: create test, request, enter result, view result
- Billing: create invoice (auto subtotal/total), record payment (**overpayment prevented**, paid/due/status auto-recalculated)

## 17. Future Improvements

- Automated test suite (Jest/Supertest for the API, Playwright for the UI)
- Full calendar-grid appointment view (current day-view + table view cover the practical need)
- File uploads for lab report attachments and patient documents
- Email/SMS notification delivery in addition to in-app notifications
- Multi-hospital / multi-branch support
