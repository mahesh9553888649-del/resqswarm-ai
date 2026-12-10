# RESQSWARM

**Emergency Response & Relief Management System**

> **Demo Notice:** All emergency incidents, supply stocks, vehicle positions, shelter counts, and road conditions included in this project are **sample demo data** modeled around **Rajampet / Annamayya District, Andhra Pradesh** for hackathon demonstration and testing. This application does not dispatch real emergency alerts, live vehicles, or real relief deliveries.

---

## 1. Project Introduction

**RESQSWARM** is a full-stack web application designed to help disaster response coordinators, volunteers, and district relief teams manage emergencies and supply deliveries from one clear, easy-to-use control room.

Built with plain everyday English and an enterprise emergency-operations interface, RESQSWARM brings together incident reporting, warehouse inventory tracking, vehicle assignment, interactive mapping, delivery timeline tracking, and a guided six-stage emergency response workflow so both technical operators and first-time volunteers can coordinate relief quickly under pressure.

---

## 2. Problem Statement

During local floods, cyclones, medical shortages, or infrastructure disruptions, relief coordination frequently breaks down due to fragmented tools:

- **Disconnected spreadsheets and phone calls** make it difficult to see which emergencies need urgent help, which supplies are running low, and which vehicles are free.
- **Over-allocation and stock mismatches** happen when multiple emergencies request the same limited warehouse stock simultaneously.
- **Route hazards and blocked roads** delay relief deliveries when dispatchers lack a clear spatial view of affected areas, supply centres, shelters, and alternate routes.
- **Complex technical software** slows down volunteers and non-technical field staff who need simple, clear instructions rather than dense logistics jargon.
- **No end-to-end audit trail** makes it hard to track whether an emergency order is still waiting, packed, on the way, or delivered.

---

## 3. Proposed Solution

RESQSWARM unifies emergency operations into a single responsive web platform backed by a coordinated planning engine:

1. **Unified Operations Dashboard:** Highlights urgent emergencies, low-stock supplies, blocked roads, and ready vehicles in a clear *"What Needs Help Now?"* view.
2. **Interactive Control-Room Map:** Visualizes emergencies, supply centres, shelters, vehicles, and color-coded delivery routes using **Google Maps JavaScript API** (with **Places API (New)** autocomplete search and browser geolocation) and automatic fallback to **OpenStreetMap + Leaflet** if Google Maps is unavailable.
3. **Coordinated Five-Helper Planning Engine:** Validates stock availability (preventing over-allocation across items), selects a suitable available vehicle by capacity, avoids blocked routes, and summarizes the final delivery plan in simple English using server-side **Gemini AI** with a fast deterministic local backup planner.
4. **End-to-End Delivery Tracking:** Automatically deducts allocated inventory, assigns the selected vehicle, creates a tracked relief order with a 4-stage progress timeline, and frees the vehicle once delivery is completed.

---

## 4. Key Features

- **Home Dashboard (`Home`)**
  - Clear KPI overview of current emergencies, available supplies, ready vehicles, and active deliveries.
  - *"What Needs Help Now?"* priority panel surfacing critical incidents, low/out-of-stock supplies, blocked roads, and available vehicles.
  - Visual summaries of emergency urgency levels and delivery progress.
- **Interactive Control-Room Map (`Delivery Routes`)**
  - Full-width and full-screen map workspace centered on Rajampet, Nandalur, and the Cheyyeru Basin.
  - Distinct color-coded markers: **Red** (emergencies), **Blue** (supply centres: *Rajampet Central Relief Depot*, *Annamayya District Medical Store*, *Kadapa Regional Reserve Warehouse*), **Green** (available vehicles), **Orange** (active delivery vehicles), and emergency shelters.
  - Clickable markers with InfoWindows, route polylines (Safe / Caution / Blocked), layer visibility filters, zoom controls, **Show My Location** (browser geolocation permission), and combined **Google Places Autocomplete + local RESQSWARM place search**.
- **Emergency Management (`Manage Emergencies`)**
  - Create, inspect, update status, resolve, or delete sample emergencies with affected people counts, urgency levels, and required supply lines.
- **Supply Inventory (`Available Supplies`)**
  - Add, edit, restock, and remove warehouse items with automatic `In Stock`, `Running Low`, and `Out of Stock` status detection and automatic stock deduction on dispatch.
- **Fleet Management (`Vehicles`)**
  - Manage relief trucks, vans, tankers, and pickups with driver assignments, load capacity (kg), status filters, and automatic status updates when assigned to or completing a delivery.
- **Delivery Tracking (`Supply Deliveries`)**
  - Create manual or coordinated delivery orders with route prefill and a live 4-stage timeline (`Waiting` → `Assigned` → `On the Way` → `Delivered Successfully`).
- **AI Team View (`AI Team`)**
  - Visualizes the five specialised helpers, each helper's task, status (`Waiting` / `Working` / `Done`), completion time, and actual results from the latest emergency test run.
- **Reports, Recent Activities & Settings**
  - Operational summaries, chronological audit log of every action, simulation timing controls, persistent browser `localStorage` state, and one-click **Reset Demo Data**.

---

## 5. Five AI Helper Roles

RESQSWARM organizes emergency planning into **5 specialised helpers** working in sequence. Rather than running five separate chatbots, these helpers execute as structured stages inside one combined planning pipeline (deterministic inventory/fleet/route verification paired with a single server-side Gemini summarisation request, plus an automatic built-in backup planner if the online AI service is busy or unavailable):

| # | Helper Name | Role & Responsibility |
|---|---|---|
| **1** | **Emergency Checker** | Inspects the reported emergency, confirms urgency level, counts affected people, and estimates total supply weight (kg). |
| **2** | **Supply Checker** | Checks warehouse inventory against every requested item, tracks remaining stock across duplicate/overlapping lines to prevent over-allocation, and reports exact shortages if stock is insufficient. |
| **3** | **Vehicle Manager** | Finds available vehicles, compares load weight against vehicle capacity (kg), and selects the best-fit vehicle and driver. |
| **4** | **Route Checker** | Evaluates sample delivery roads between supply depots and the emergency location, avoids blocked routes, and recommends the safest/fastest open path. |
| **5** | **Main Coordinator** | Combines all four helper outputs into a go/hold dispatch decision and plain-English step-by-step delivery plan, creating the final relief order when all checks pass. |

---

## 6. Six-Stage Emergency Workflow

Clicking **Test Emergency Response** runs the complete interactive 6-stage emergency simulation (either generating a fresh sample flood scenario or running against an existing open emergency):

```text
[1. Detect Emergency]
        │  Captures emergency location, urgency, affected people & needed supplies
        ▼
[2. Check Available Supplies]
        │  Verifies warehouse stock across all depots and flags any shortages
        ▼
[3. Find Available Vehicle]
        │  Selects a free vehicle and driver matched to the estimated cargo weight
        ▼
[4. Check Delivery Route]
        │  Picks the safest open sample route and avoids blocked corridors
        ▼
[5. Create Delivery Order]
        │  Generates an order ID, deducts stock, assigns the vehicle & logs activity
        ▼
[6. Track Delivery Progress]
           Updates the 4-stage delivery timeline (Waiting → Assigned → On the Way → Delivered)
```

If supplies are short, no vehicles are free, or all sample routes are blocked, the workflow pauses cleanly at Step 5 and clearly explains what must be resolved before dispatching.

---

## 7. Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React, Motion |
| **Maps & Search** | Google Maps JavaScript API (`@vis.gl/react-google-maps`, Places API New), OpenStreetMap + Leaflet fallback (`leaflet`) |
| **Backend Server** | Node.js, Express 4, `tsx`, `dotenv` (single HTTP server on port 3000 with Vite middleware in development) |
| **AI Coordination** | `@google/genai` (server-side proxy route `/api/coordinate-emergency` with 12-second timeout and deterministic local fallback) |
| **State & Persistence** | React Context + `localStorage` (`resqswarm_state_v2`) with demo reset support |

---

## 8. Project Architecture

### High-Level System Flow

```text
┌────────────────────────────────────────────────────────────────────┐
│                     React SPA (Vite + Tailwind)                    │
│  Home · Emergencies · Supplies · Vehicles · Map · Orders · AI Team │
│                  ResqSwarmContext + localStorage                   │
└───────────────┬────────────────────────────────────┬───────────────┘
                │ POST /api/coordinate-emergency     │ Maps & Places
                ▼                                    ▼
┌────────────────────────────────────┐   ┌───────────────────────────┐
│     Express Server (server.ts)     │   │ Google Maps JS + Places   │
│  1. Input validation (400 errors)  │   │ (Auto-fallback to OSM /   │
│  2. Deterministic stock/fleet/     │   │  Leaflet if unavailable)  │
│     route planner (no over-alloc)  │   └───────────────────────────┘
│  3. Gemini AI summary (12s guard)  │
│  4. Built-in plain-English backup  │
└────────────────────────────────────┘
```

### Directory Structure

```text
.
├── index.html                           # HTML entry point and page metadata
├── metadata.json                        # Application metadata and permissions
├── package.json                         # Scripts and dependencies
├── server.ts                            # Express API server + Vite dev middleware (port 3000)
├── tsconfig.json                        # TypeScript compiler configuration
├── vite.config.ts                       # Vite + Tailwind v4 configuration
├── .env.example                         # Environment variable template (no secrets)
└── src/
    ├── main.tsx                         # React root entry point
    ├── App.tsx                          # Page routing shell and layout wrapper
    ├── index.css                        # Global Tailwind v4 stylesheet
    ├── types/
    │   └── resqswarm.ts                 # Domain models & TypeScript interfaces
    ├── data/
    │   └── demoData.ts                  # Sample Rajampet / Annamayya District dataset
    ├── context/
    │   └── ResqSwarmContext.tsx         # Central state management, workflows & localStorage sync
    ├── components/
    │   ├── Layout.tsx                   # Responsive navy sidebar, header & notifications
    │   ├── EmergencySimulationModal.tsx # Interactive 6-stage emergency simulation modal
    │   ├── ui/                          # Shared tables, badges, modals & toasts
    │   └── map/
    │       ├── GoogleEmergencyMap.tsx   # Google Maps JS + Places Autocomplete integration
    │       ├── LeafletEmergencyMap.tsx  # OpenStreetMap / Leaflet fallback map
    │       └── mapDataHelpers.ts        # Geo-coordinates, route paths & local search index
    └── pages/
        ├── CommandCentrePage.tsx        # Home dashboard & "What Needs Help Now?"
        ├── IncidentsPage.tsx            # Manage Emergencies
        ├── InventoryPage.tsx            # Available Supplies
        ├── FleetPage.tsx                # Vehicles
        ├── RoutePlanningPage.tsx        # Interactive Control-Room Map & Delivery Routes
        ├── ReliefOrdersPage.tsx         # Supply Deliveries & 4-stage tracking timeline
        ├── AiTeamPage.tsx               # Five AI Helpers workflow & latest run details
        ├── ReportsPage.tsx              # Operations reports & exports
        ├── ActivityLogPage.tsx          # Chronological activity log
        └── SettingsPage.tsx             # Simulation speed, preferences & demo data reset
```

### Backend Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Returns server status and whether server-side Gemini coordination is configured (never returns key values). |
| `POST` | `/api/coordinate-emergency` | Runs deterministic stock, fleet, and route checks and generates simple-English summaries for all 5 helpers. |

---

## 9. Installation Instructions

### Prerequisites

- **Node.js** v20+ (v22 recommended)
- **npm** (or **bun**)

### 1. Clone the Repository

```bash
git clone <your-repository-url>
cd <your-project-folder>
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your own keys locally (never commit `.env` to Git):

```bash
cp .env.example .env
```

Environment variable keys used by the app (see `.env.example`):

- `GEMINI_API_KEY` — *(Optional, server-side only)* Enables Gemini AI summaries in `/api/coordinate-emergency`. If omitted or temporarily unavailable, RESQSWARM automatically uses its built-in local backup planner.
- `VITE_GOOGLE_MAPS_API_KEY` — *(Optional, browser-restricted key)* Enables Google Maps JavaScript API and Places Autocomplete on the Delivery Routes map. If omitted or unavailable, RESQSWARM automatically switches to OpenStreetMap with Leaflet.
- `APP_URL` — *(Optional)* Hosted application URL when deployed.

### 4. Run in Development Mode

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

### 5. Type-Check and Production Build

```bash
npm run lint     # Runs TypeScript type-checking (tsc --noEmit)
npm run build    # Builds production frontend assets into dist/
```

---

## 10. Testing and Quality Assurance

RESQSWARM underwent a structured quality audit covering build integrity, server reliability, emergency coordination edge cases, and data logic:

- **Build & Type Safety:** Verified clean production build (`npm run build`) and zero TypeScript errors (`npm run lint`).
- **Server & WebSocket Verification:** Verified `200 OK` responses on `/`, `/api/health`, and frontend modules, plus `101 Switching Protocols` (`vite-hmr`) on the shared port 3000 server.
- **Emergency Coordination API Scenarios (`/api/coordinate-emergency`):**
  - *Normal Flood Dispatch:* Verified safe route selection (`RTE-01`, avoiding blocked roads), vehicle matching, and dispatch approval.
  - *Supply Shortage:* Verified shortage detection and order hold when requested stock exceeds inventory.
  - *No Available Vehicles:* Verified dispatch pause when all vehicles are busy or under maintenance.
  - *All Routes Blocked:* Verified safe dispatch halt when no open roads exist.
  - *Duplicate / Overlapping Supply Lines:* Verified cumulative stock tracking prevents over-allocation across repeated supply requests (e.g., two requests of 30 boxes against 42 in stock correctly detect an 18-box shortfall).
  - *Timeout & Fallback Handling:* Verified 12-second AI request timeout and clean plain-English fallback without exposing raw JSON errors.
  - *Malformed Input Handling:* Verified `400 Bad Request` response for missing payload fields.
- **State & Map Helper Verification:** Verified stock status transitions (`In Stock`, `Low Stock`, `Out of Stock`), vehicle marker color mapping, HTML escaping, Rajampet/Nandalur/Cheyyeru Basin locations, 3 supply depots, 4 shelters, and `localStorage` JSON serialization roundtrips.
- **Manual Browser Verification Checklist:** Live Google Maps tile rendering, live Places Autocomplete network requests, browser geolocation prompts, responsive mobile/desktop viewport inspection, and browser refresh persistence should be verified directly in a live browser environment with your configured API keys.

---

## 11. Future Improvements

- **Cloud Database & Multi-User Authentication:** Persist emergencies, inventory, fleet assignments, and audit logs in a shared real-time database (e.g., Firestore or PostgreSQL) with role-based access for district coordinators, warehouse managers, and field drivers.
- **Live Vehicle GPS & Field Driver App:** Replace simulated vehicle coordinates with real-time GPS tracking and mobile proof-of-delivery updates.
- **Live Traffic, Weather & Flood Feeds:** Integrate real-time road closure alerts, rainfall/river-level feeds, and Google Routes API travel-time estimates.
- **Automated Notifications:** Send SMS, WhatsApp, or push alerts to drivers and shelter coordinators when orders are assigned or routes change.
- **Automated End-to-End Browser Tests:** Add Playwright/Cypress UI test suites to continuously verify live map interactions, forms, responsive layouts, and reload persistence in CI.
