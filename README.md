# 🏗️ BuildTrack — Construction Progress Dashboard

A full-stack construction site progress tracking platform combining WhatsApp bot automation with a modern web dashboard. Analyzes construction site images using AI and provides real-time progress updates to project stakeholders.

**Backend**: Node.js + Express + MongoDB  
**Frontend**: React + Vite + Tailwind CSS + React Router  
**AI Services**: Google Gemini 1.5 (image analysis) + Groq LLaMA 3 (message formatting)  
**Communication**: Twilio WhatsApp API

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    BuildTrack Platform                      │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  WhatsApp Users          Web Dashboard (React)              │
│         │                        │                          │
│         └────────┬───────────────┘                          │
│                  │                                          │
│         ┌────────▼──────────┐                              │
│         │  Express Backend  │                              │
│         │   + MongoDB       │                              │
│         └────────┬──────────┘                              │
│                  │                                          │
│         ┌────────┴──────────┐                              │
│         │                   │                              │
│    ┌────▼──────┐  ┌────────▼────┐                         │
│    │  Gemini   │  │    Groq     │                         │
│    │ (Analysis)│  │ (Formatting)│                         │
│    └───────────┘  └─────────────┘                         │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

## Tech Stack

| Layer        | Technology                      |
| ------------ | ------------------------------- |
| **Frontend** | React 19, Vite, TypeScript, Tailwind CSS, React Router |
| **Backend**  | Node.js 20+, Express.js, MongoDB, Mongoose |
| **WhatsApp** | Twilio API with Image Support   |
| **AI**       | Google Gemini 1.5, Groq LLaMA 3 |
| **Auth**     | JWT + Cookies, Role-based Access Control |
| **Utilities**| Multer (file uploads), Node-cron (scheduling) |

---

## Quick Start

### 1. Clone & Install Dependencies

```bash
# Clone repository
git clone <repo-url>
cd whatsapp-construction-bot

# Install backend dependencies
npm install

# Install frontend dependencies
cd frontend
npm install
cd ..
```

### 2. Configure Environment

```bash
# Create backend .env (root directory)
cp .env.example .env
```

**Required environment variables:**
- `MONGODB_URI` — MongoDB connection string (local: `mongodb://localhost:27017/construction-bot`)
- `TWILIO_ACCOUNT_SID` — From [Twilio Console](https://console.twilio.com)
- `TWILIO_AUTH_TOKEN` — From Twilio Console
- `TWILIO_WHATSAPP_NUMBER` — Your Twilio WhatsApp Sandbox number
- `GOOGLE_GENERATIVE_AI_API_KEY` — From [Google AI Studio](https://aistudio.google.com/apikey)
- `GROQ_API_KEY` — From [Groq Console](https://console.groq.com)
- `JWT_SECRET` — Random string for token signing
- `ADMIN_PHONE` — Your admin WhatsApp number (e.g., `+1234567890`)
- `PORT` — Server port (default: 3000)

### 3. Set Up Twilio WhatsApp Sandbox

1. Go to [Twilio Console → Messaging → Try it out → WhatsApp](https://console.twilio.com/us1/develop/sms/try-it-out/whatsapp-learn)
2. Join the sandbox by texting the provided code to the number
3. Set the **webhook URL** in sandbox settings:
   - **WHEN A MESSAGE COMES IN**: `https://your-ngrok-url.ngrok.io/webhook`
   - **Method**: POST

### 4. Expose Localhost (Development)

```bash
# In a separate terminal
npx ngrok http 3000
```

Copy the HTTPS URL and update your Twilio webhook configuration.

### 5. Start the Application

**Backend** (root directory):
```bash
npm start          # Production
npm run dev        # Development with auto-reload
```

**Frontend** (in another terminal):
```bash
cd frontend
npm run dev        # Vite dev server (http://localhost:5173)
```

The backend API runs on `http://localhost:3000`  
The frontend dashboard runs on `http://localhost:5173`

### 6. Test

**WhatsApp Bot:**
- Send a construction site photo to your Twilio sandbox number
- Receive a structured progress analysis

**Dashboard:**
- Navigate to `http://localhost:5173`
- Login with your credentials
- View/manage projects, clients, and progress reports

---

## API Routes

### Authentication
- `POST /api/auth/login` — User login
- `POST /api/auth/logout` — User logout
- `POST /api/auth/change-password` — Change password

### Projects
- `GET /api/projects` — List all projects
- `POST /api/projects` — Create project (builder only)
- `GET /api/projects/:projectId` — Get project details

### Clients
- `GET /api/clients?projectId=...` — List clients
- `POST /api/clients` — Create client
- `PUT /api/clients/:clientId` — Update client
- `DELETE /api/clients/:clientId` — Delete client
- `POST /api/clients/import` — Bulk import from CSV

### Updates (Progress Reports)
- `POST /api/upload` — Submit construction image for analysis
- `GET /api/reports` — Get analysis history
- `GET /api/dashboard-stats` — Get project statistics

### Webhooks
- `POST /webhook` — Twilio WhatsApp message handler

### Builders
- `GET /api/builders` — List builders (admin only)
- `POST /api/builders/invite` — Invite new builder

---

## Example Response

### WhatsApp Bot Response

When a construction site photo is sent:

```
🏗️ PROJECT UPDATE

📊 Progress: 45%
⚠️ Status: On Track

🧱 Work Detected:
✔️ Columns
✔️ Beams
✔️ Slab
✔️ Reinforcement

❌ Missing Work:
- Formwork

🔍 Risk Level: Low
📈 Confidence: High
```

### Dashboard Features

- **Project Management** — Create and manage multiple construction projects
- **Client Management** — Add clients, track contacts, send updates
- **Progress Tracking** — View AI-analyzed progress reports with confidence scores
- **Analytics Dashboard** — Real-time project statistics and timelines
- **User Management** — Role-based access (Super Admin, Builder, Client)
- **Update History** — Complete audit log of all project updates
- **Bulk Import** — CSV import for clients and project data

---

## Database Models

### User
- `phone` (string, unique) — WhatsApp phone number
- `role` (enum) — `super_admin`, `builder`, `client`
- `projectId` (string) — Associated project
- `status` (enum) — `active`, `suspended`, `expired`
- `expiryDate` (date) — Account expiration (30 days default)
- `lastLogin` (date) — Last login timestamp
- `mustChangePassword` (boolean) — Force password change on next login

### Project
- `projectId` (string, unique) — Project identifier
- `projectName` (string) — Display name
- `builderPhone` (string) — Primary builder contact
- `clients` (array) — Associated client phone numbers
- `createdAt` (date) — Creation timestamp

### Update
- `projectId` (string) — Associated project
- `imageUrl` (string) — Uploaded image URL
- `analysisResult` (object) — Gemini analysis output
- `progress` (number) — Calculated progress percentage
- `riskLevel` (enum) — `low`, `medium`, `high`
- `timestamp` (date) — When update was submitted

### Analysis
- `updateId` (ObjectId) — Associated update
- `workDetected` (array) — Array of detected work items
- `missingWork` (array) — Expected work not detected
- `confidence` (number) — Analysis confidence score

### Image
- `updateId` (ObjectId) — Associated update
- `filename` (string) — Stored filename
- `mimetype` (string) — File MIME type
- `size` (number) — File size in bytes

---

## Project Structure

```
whatsapp-construction-bot/
├── frontend/                    # React Vite Dashboard
│   ├── src/
│   │   ├── components/         # React components
│   │   ├── pages/             # Page components
│   │   ├── context/           # Context (Auth, etc.)
│   │   ├── lib/               # Utilities
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js
│   ├── tsconfig.json
│   └── package.json
├── src/
│   ├── controllers/            # Request handlers
│   ├── models/                # Mongoose schemas
│   ├── routes/                # Express routes
│   ├── middleware/            # Auth, logging, etc.
│   ├── services/              # AI services (Gemini, Groq)
│   ├── jobs/                  # Cron jobs (expiry check)
│   └── utils/                 # Helpers (logger, Twilio, etc.)
├── config/
│   └── constants.js           # App constants
├── public/uploads/            # Uploaded images
├── scripts/
│   ├── seedData.js           # Database seeding
│   ├── labelImages.js        # Image labeling utility
│   └── add_credentials.js    # Credential management
├── server.js                  # App entry point
├── package.json
└── README.md
```

---

## Key Features

✅ **Dual Interface** — WhatsApp bot + web dashboard  
✅ **AI Image Analysis** — Google Gemini 1.5 computer vision  
✅ **Real-time Updates** — Instant progress notifications via Twilio  
✅ **Role-based Access** — Admins, builders, clients with permissions  
✅ **Database Persistence** — MongoDB with Mongoose ODM  
✅ **Auto Expiry** — Scheduled user account expiration (configurable)  
✅ **Bulk Operations** — CSV import for clients and projects  
✅ **Secure Auth** — JWT tokens with password hashing  
✅ **Production Ready** — Error handling, logging, CORS, graceful shutdown  

---

## Environment Variables Reference

```env
# Server
PORT=3000
NODE_ENV=production

# Database
MONGODB_URI=mongodb://localhost:27017/construction-bot

# Twilio
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_WHATSAPP_NUMBER=+1234567890

# AI Services
GOOGLE_GENERATIVE_AI_API_KEY=your_gemini_key
GROQ_API_KEY=your_groq_key

# Security
JWT_SECRET=your_random_secret_key
ADMIN_PHONE=+1234567890

# Optional
LOG_LEVEL=info
```

---

## Development Commands

```bash
# Backend
npm start              # Production server
npm run dev           # Dev with auto-reload

# Frontend
cd frontend
npm run dev           # Vite dev server
npm run build         # Production build
npm run preview       # Preview production build

# Utilities
npm run label         # Run image labeling script
```

---

## Testing

### WhatsApp Bot Testing

**Send an image via WhatsApp:**
1. Start the dev server: `npm run dev`
2. Expose with ngrok: `npx ngrok http 3000`
3. Update Twilio webhook URL with ngrok URL
4. Send a construction site image to your Twilio sandbox number
5. Receive AI-analyzed progress report

### API Testing with cURL

```bash
# Health check
curl http://localhost:3000/health

# Login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"phone":"+1234567890","password":"password"}'

# Get projects (requires valid JWT)
curl http://localhost:3000/api/projects \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# Upload construction image
curl -X POST http://localhost:3000/api/upload \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "image=@/path/to/image.jpg" \
  -F "projectId=PROJECT_ID"
```

---

## Edge Cases Handled

| Scenario              | Response                                    |
| --------------------- | ------------------------------------------- |
| No image sent         | "Please send a construction site image 📸"  |
| Invalid file type     | "Unsupported file type. Send JPG/PNG."      |
| Blurry / unclear      | "Unable to confidently analyze the image"   |
| Gemini timeout        | Fallback message                            |
| Unauthorized access   | 401 Unauthorized                            |
| User expired          | Account access denied                       |
| Database error        | 500 Internal Server Error (logged)          |

---

## Troubleshooting

### Backend won't connect to MongoDB
```bash
# Check MongoDB is running
mongod --version

# Update MONGODB_URI in .env
MONGODB_URI=mongodb://localhost:27017/construction-bot
```

### Twilio webhook not receiving messages
- Verify ngrok is running and URL is updated in Twilio Console
- Check firewall/proxy settings aren't blocking ngrok
- Ensure `POST /webhook` endpoint is accessible

### Frontend API calls failing
- Verify backend is running on correct port (3000)
- Check CORS origin is allowed in server.js
- Ensure JWT token is sent in Authorization header

### Images not analyzing
- Verify `GOOGLE_GENERATIVE_AI_API_KEY` is valid
- Check image file size (max 25MB)
- Ensure image is clear construction site photo
- Check Gemini API quota

---

## License

MIT

---
#   c o n s t r u c t i o n - b o t  
 