# 🏗️ BuildTrack — Enterprise AI Construction Progress Tracking Platform

BuildTrack is a production-ready, SaaS platform designed for construction builders and their clients. It automates site progress reporting by combining a WhatsApp chatbot (using Google Gemini and Groq LLaMA) with a modern React web dashboard. 

---

## 🌟 Key Upgrades & Startup-Grade Features

### 🔒 Enterprise Security
- **Security Headers**: Powered by `helmet` to mitigate clickjacking, XSS, and MIME-sniffing.
- **OTP Brute-Force Lockout**: User accounts lock verification attempts after 5 consecutive incorrect OTP inputs.
- **Strict Rate Limiting**: Dedicated limits applied to auth, API, and webhook routes to prevent abuse/DDoS.
- **Environments CORS**: Dynamically restricts web requests to defined origin hosts in production.

### ⚡ Reliability & Performance
- **Queue Throttling & Concurrent Limits**: Agenda job runners configured with controlled concurrency limit (3) and lock time guarantees (10 mins) to prevent task overlapping.
- **Log Rotation**: Automatic Winston log file rotators limiting log archives to 50MB and 30-day retention to prevent disk exhaustion.
- **Resilient Media Downloads**: Secure, authenticated binary downloads from Twilio Media servers using Twilio Basic Auth.
- **Proxy Header Detection**: Auto-detects reverse proxies and load balancer headers (`x-forwarded-proto`, `x-forwarded-host`) to resolve correct client IPs.

### 💼 Multi-Project & Multi-Builder Architecture
- **Multi-Owner Access**: Projects support dedicated `ownerPhone` and `adminPhones` lists, enabling multi-user admin and builder management.
- **Real-Time Webhook Processing**: Direct message commands (e.g., `JOIN`, `HELP`) processed with immediate receipt acknowledgments.

---

## 🏗️ Architecture Flow

```
┌─────────────────────────────────────────────────────────────┐
│                    BuildTrack Platform                      │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  WhatsApp Users          Web Dashboard (React)              │
│         │                        │                          │
│         └────────┬───────────────┘                          │
│                  │ (Helmet, CORS, Rate Limiters)            │
│         ┌────────▼──────────┐                               │
│         │  Express Backend  │ ◄── [Agenda Queue Scheduler]  │
│         │   + MongoDB       │                               │
│         └────────┬──────────┘                               │
│                  │                                          │
│         ┌────────┴──────────┐                               │
│         │                   │                               │
│    ┌────▼──────┐  ┌────────▼────┐                           │
│    │  Gemini   │  │    Groq     │                           │
│    │ (Vision)  │  │ (Formatting)│                           │
│    └───────────┘  └─────────────┘                           │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## 🛠️ Tech Stack

- **Frontend**: React 19, Vite, Tailwind CSS, React Router 7
- **Backend**: Node.js 20+, Express.js, MongoDB + Mongoose 8
- **Background Jobs**: Agenda (MongoDB-backed queue), Node-Cron
- **Messaging**: Twilio WhatsApp API
- **AI Engine**: Google Gemini 1.5 (Computer Vision) + Groq LLaMA 3 (Language Formatting)
- **Payment Gateway**: Razorpay (JWT + OTP verified)

---

## 🚀 Quick Start

### 1. Prerequisites
- Node.js >= 20
- MongoDB running locally or a MongoDB Atlas URI

### 2. Installation
```bash
# Clone the repository
git clone <repo-url>
cd whatsapp-construction-bot

# Install backend packages
npm install

# Install frontend packages
cd frontend
npm install
cd ..
```

### 3. Setup Environment Variables
Create a `.env` file in the root directory:
```bash
cp .env.example .env
```
Ensure all required variables in `.env` are filled out properly. See [Environment Reference](#environment-reference) below.

### 4. Running the Development Server
To launch both the Node.js Express backend and the Vite web dashboard in development mode:

**Backend**:
```bash
npm run dev
```
Runs Express at `http://localhost:3000` (or configured port) and initializes the MongoDB connection.

**Frontend**:
```bash
cd frontend
npm run dev
```
Runs Vite dev server at `http://localhost:5173`. Proxies `/api/*` and `/webhook` requests automatically to backend on port `3001` or custom port.

---

## 🖥️ Production Process Management (PM2)

Manage the backend node process continuously in staging or production using PM2:

```bash
# Start backend in production mode using ecosystem profile
pm2 start ecosystem.config.js --env production

# View real-time log outputs
pm2 logs buildtrack-backend

# Stop/Restart process
pm2 restart buildtrack-backend
pm2 stop buildtrack-backend
```

---

## 📋 Production Checklist

Before launching BuildTrack to live traffic, complete this checklist:
- [ ] **Secret Configuration**: Ensure `JWT_SECRET` is strong and randomized.
- [ ] **Rate Limiting**: Configure `authLimiter` to 5-10 attempts per minute to block OTP brute-forcing.
- [ ] **Reverse Proxy Config**: Ensure ngrok, Nginx, or Cloudflare headers are enabled so Express rates limit client IPs, not the proxy host.
- [ ] **Winston Logging**: Confirm logs directory exists and is writable. Daily rotation should verify file limits under 50MB.
- [ ] **Database Connection Options**: Use standard auto-reconnect configurations on Mongoose setup.
- [ ] **Razorpay Keys**: Swap test credentials with live webhooks and keys.

---

## 🔌 API Route Catalog

### Authentication
- `POST /api/auth/login` — Sign in and receive JWT token cookie.
- `POST /api/auth/verify-otp` — Complete sign in using two-factor OTP.
- `POST /api/auth/logout` — Revoke and clean active credentials session.

### Dashboard & Metrics
- `GET /api/dashboard/summary` — Standardized stats summary (projects count, active clients, and recent progress updates).
- `GET /api/updates` — Paginated construction updates log with optional regex keyword `search` and `projectId` filtering.
- `GET /health` — Diagnostics check returning DB connectivity status, system memory stats, and uptime logs.

### Project Management
- `GET /api/projects` — Fetch list of authorized active construction projects.
- `POST /api/projects` — Instantiate a new construction project (Builder/Super Admin only).
- `GET /api/projects/:projectId` — Fetch full details of a project by unique ID.
- `GET /api/projects/:projectId/stats` — Metrics endpoint compiling specific client subscription states and progress tallies.

### Client Management
- `GET /api/clients` — Query clients associated with builder accounts.
- `POST /api/clients` — Manually enroll a new construction client.
- `PUT /api/clients/:id` — Edit client names, numbers, or project assignments.
- `DELETE /api/clients/:id` — Soft-delete client and detach access hooks.
- `POST /api/clients/bulk` — Upload CSV spreadsheet to batch-register multiple client accounts.

---

## 💬 WhatsApp Command Center

Clients and Builders can directly interface with BuildTrack's Twilio number using the following commands:
- **`JOIN [PROJECT_ID]`**: Register as a client to a specific project.
- **`LEAVE [PROJECT_ID]`**: Opt-out of updates for a project.
- **`HELP`**: Query instructions for using the bot interface.
- **`STATUS`**: Request a short status message of the active project.

---

## 💾 Environment Reference

```env
# Server Configuration
PORT=3000
NODE_ENV=production
PUBLIC_URL=https://remodeler-vaseline-goon.ngrok-free.dev

# Database Configuration
MONGODB_URI=mongodb://localhost:27017/construction-bot

# Twilio Credentials
TWILIO_ACCOUNT_SID=ACXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_PHONE_NUMBER=whatsapp:+14155238886

# Generative AI APIs
GEMINI_API_KEY=AIzaSyD-XXXXXXXXXXXXXXXXXXXXXXXXXXXX
GROQ_API_KEY=gsk_XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX

# Security Settings
JWT_SECRET=your_jwt_signing_secret
ADMIN_PHONE=+918096886110
```

---

## 🛠️ Dev / Slash Commands Recommendations

To ensure your goals are completed successfully and robustly, you can use these custom commands:
- Use **`/goal`** when triggering long-running test suites or database migration tasks.
- Use **`/schedule`** to automate health diagnostic checks or log checks on a cron expression.
- Use **`/grill-me`** when align-checking architectures or design decisions.