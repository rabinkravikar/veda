# VEDA DHARMA (वेद धर्म)

**Global Vedic Knowledge, Sanatana Dharma & Sacred Services Platform**

> *सत्यं वद । धर्मं चर । स्वाध्यायान्मा प्रमदः ॥ (तैत्तिरीयोपनिषद् १.११)*

VEDA DHARMA is a full-stack, modular, multilingual MERN ecosystem connecting spiritual seekers, Sanskrit students, Vedic scholars, Acharyas, Pandits, Astrologers, Numerologists, and Hindu communities worldwide.

---

## 1. Key Capabilities & 19 Core Modules

1. **Home (`/`)** — Temple-manuscript hero, live Bikram Sambat Panchanga ticker, Daily Shloka, 12-pillar ecosystem navigator, canonical scriptures, upcoming Tithis, and verified Acharyas.
2. **About Veda Dharma (`/about`)** — Shastric fidelity charter, lineage respect, and practitioner onboarding.
3. **Vedic Knowledge (`/vedic-knowledge`)** — Purusharthas, Shad-Darshanas, 16 Samskaras, and peer-reviewed treatises.
4. **Scripture Library (`/scriptures`)** — Hierarchical reader for Rigveda, Upanishads, Srimad Bhagavad Gita, and Shiva Mahapurana with Devanagari, IAST transliteration, Padachheda, and commentaries.
5. **Mantra & Shloka Library (`/mantras`)** — Searchable Mantra Kosha with Rishi, Chandas, Devata, chanting Vidhi, and an interactive **108-bead Rudraksha Mala Japa Counter**.
6. **Puja Paddhati (`/puja-paddhati`)** — Step-by-step Nitya Panchopachara & Sri Satyanarayana Vrata guides with interactive checkable Samagri lists and Sanskrit mantras.
7. **Vedic Astrology (`/astrology`)** — Sidereal Dwadasha Rashis, Nakshatra harmony, and Parashari/Jaimini Jyotisha foundations.
8. **Numerology (`/numerology`)** — Live Vedic Ank Jyotish calculator computing **Mulank**, **Bhagyank**, and **Namank** with Graha mantras and sadhana advice.
9. **Hindu Calendar / Nepali Patro (`/calendar`)** — Interactive AD-to-Bikram Sambat Panchanga inspector and filterable Ekadashi, Purnima, Amavasya, Pradosh, and Sankranti timeline.
10. **Pandit Booking (`/pandits`)** — Discover verified Pandits & Acharyas and submit Sankalpa Puja bookings (`Gotra`, `Nakshatra`, online or in-person).
11. **Astrology Consultation (`/consultations`)** — Schedule 1-on-1 Janma Kundali, Vivaha Melapak, Numerology, or Vastu consultations.
12. **Spiritual Articles & Blog (`/articles`)** — Filterable multilingual essays verified by Vedic scholars.
13. **Tantra & Agama (`/tantra-agama`)** — Responsible, scholarly exploration of Shaiva, Vaishnava Pancharatra, and Shakta Agamas (`Jnana`, `Yoga`, `Kriya`, `Charya`).
14. **Yoga & Meditation (`/yoga-meditation`)** — Patanjali’s Ashtanga Yoga framework + interactive 10-minute silent *So’ham* Dhyana timer.
15. **Veda Mitra AI Spiritual Assistant (`/ai-assistant`)** — Context-aware spiritual Q&A with canonical Sanskrit citations (supports live Gemini API + offline shastric engine).
16. **User Dashboard (`/dashboard/user`)** — Track Puja bookings, consultations, bookmarks, and Panchanga reminders.
17. **Pandit / Practitioner Dashboard (`/dashboard/practitioner`)** — Confirm or complete incoming ritual bookings and Jyotisha consultations.
18. **Admin Dashboard (`/dashboard/admin`)** — Platform metrics, practitioner KYC verification queue, and 8-role Sangha directory.
19. **Contact & Support (`/contact`)** — Seva helpline and temple/ashram partnership inquiries.

---

## 2. Architecture & Technology Stack

### Frontend (`frontend/`)
- **React 19 + Vite 6**
- **Tailwind CSS v4** — Custom sacred theme (`Deep Maroon`, `Saffron`, `Muted Gold`, `Ivory`, `Warm White`, `Earthy Brown`) + *Cormorant Garamond*, *Plus Jakarta Sans*, and *Noto Serif Devanagari*.
- **Redux Toolkit** — `auth`, `ui`, `knowledge`, and `booking` slices.
- **React Router DOM v7** — Public, Auth, and RBAC-guarded Dashboard layouts.
- **Extensible 4-Language i18n (`src/i18n/`)** — Native UI + content localization for **English (`en`)**, **Nepali (`ne`)**, **Hindi (`hi`)**, and **Sanskrit (`sa`)**.
- **React Hook Form + Zod + Axios + Socket.IO Client**

### Backend (`backend/`)
- **Node.js + Express.js** (ES Modules)
- **MongoDB Atlas + Mongoose** — 16 scalable schemas (`User`, `Category`, `Article`, `Scripture`, `Shloka`, `Mantra`, `PujaProcedure`, `CalendarEvent`, `PanditProfile`, `Booking`, `Consultation`, `Payment`, `Review`, `Notification`, `Conversation`, `AIInteraction`).
  - *Resilient Hybrid Boot*: Automatically connects to MongoDB Atlas when `MONGODB_URI` is provided, and gracefully operates in **Shastric Seed Mode** out-of-the-box for instant local evaluation.
- **JWT + bcryptjs + 8-Role RBAC** (`super_admin`, `admin`, `content_editor`, `vedic_scholar`, `pandit`, `astrologer`, `numerologist`, `user`)
- **Zod Request Validation + Helmet + Rate Limiting + Socket.IO + Cloudinary / AI / Payment / Email Service Adapters**

---

## 3. Project Structure

```text
Rabin-dada/
├── backend/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── app.js
│       ├── server.js
│       ├── config/        # env, db, roles, cloudinary, socket
│       ├── controllers/   # auth, user, scripture, knowledge, puja, calendar, pandit, booking, ai, admin
│       ├── middleware/    # auth/RBAC, zod validation, centralized error handler
│       ├── models/        # 16 Mongoose schemas + localized text plugin
│       ├── routes/        # Modular /api/v1 REST endpoints
│       ├── services/      # AI assistant, Panchanga/BS calendar, Numerology, Payment, Email
│       ├── utils/         # ApiError, ApiResponse, JWT, authentic Vedic seedData & seedRunner
│       └── validators/    # Zod schemas
└── frontend/
    ├── .env.example
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── app/           # Redux store
        ├── components/    # Navbar, Footer, LanguageSwitcher, ShlokaCard, PanditCard, PanchangaWidget
        ├── features/      # Redux slices (auth, ui, knowledge, booking)
        ├── i18n/          # English, Nepali, Hindi & Sanskrit dictionaries
        ├── layouts/       # MainLayout, DashboardLayout, AuthLayout
        ├── pages/         # All 19 platform modules + Role Dashboards
        ├── routes/        # AppRouter with ProtectedRoute RBAC
        └── services/      # Axios API client, Socket.IO client & domain services
```

---

## 4. Setup & Running Locally

### Prerequisites
- **Node.js** v18+ (tested on Node v26) and **npm**
- *(Optional)* **MongoDB Atlas** connection string & **Gemini API Key**

### Step 1: Configure Environment Variables
 Both `backend/.env` and `frontend/.env` are pre-configured for immediate local execution (`PORT=5050` for Backend API and `5173` for Vite Frontend).
- To connect a live MongoDB Atlas cluster or Gemini LLM key, update `backend/.env`:
  ```env
  PORT=5050
  MONGODB_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/veda_dharma
  JWT_SECRET=replace_with_strong_production_secret
  AI_API_KEY=your_gemini_api_key
  ```
- *(Optional)* Seed your MongoDB Atlas cluster with initial scriptures, shlokas, mantras, pujas, calendar events, and pandits:
  ```bash
  cd backend
  npm run seed
  ```

### Step 2: Install & Run Backend
```bash
cd backend
npm install
npm run dev
```
Backend API runs at `http://localhost:5050` (Health check: `http://localhost:5050/api/v1/health`).

### Step 3: Install & Run Frontend
```bash
cd frontend
npm install
npm run dev
```
Frontend application runs at `http://localhost:5173`.

---

## 5. Demo Accounts for Role Testing

All pre-seeded demo accounts share password: **`Veda@108`** (also selectable via 1-click pills on `/login`):

| Role | Email | Dashboard Route |
| :--- | :--- | :--- |
| **Regular Seeker** | `seeker@vedadharma.org` | `/dashboard/user` |
| **Pandit / Priest** | `pandit@vedadharma.org` | `/dashboard/practitioner` |
| **Vedic Astrologer** | `astrologer@vedadharma.org` | `/dashboard/practitioner` |
| **Admin** | `admin@vedadharma.org` | `/dashboard/admin` |
| **Super Admin** | `superadmin@vedadharma.org` | `/dashboard/admin` |
