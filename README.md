<div align="center">

# FinPulse AI

### Multi-Platform Financial Intelligence, Screening & Portfolio Workspace

[![Node.js](https://img.shields.io/badge/Node.js-20%20%7C%2022-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.x%20%7C%207.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![React](https://img.shields.io/badge/React-19.x-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-8.x-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev)
[![Expo](https://img.shields.io/badge/Expo-SDK%2058-000020?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-NeonDB-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://neon.tech)
[![Prisma](https://img.shields.io/badge/Prisma-7.x-2D3748?style=for-the-badge&logo=prisma&logoColor=white)](https://prisma.io)
[![Electron](https://img.shields.io/badge/Electron-43.x-47848F?style=for-the-badge&logo=electron&logoColor=white)](https://electronjs.org)
[![Tests](https://img.shields.io/badge/Tests-38%20Passed%20(100%25)-success?style=for-the-badge&logo=node.js&logoColor=white)](#automated-testing--qa-architecture)
[![License](https://img.shields.io/badge/License-Apache%202.0-blue?style=for-the-badge)](LICENSE)
[![Deployed on Render](https://img.shields.io/badge/Deployed%20on-Render-46E3B7?style=for-the-badge&logo=render&logoColor=white)](https://render.com)

**FinPulse AI** is a full-stack financial intelligence platform combining live global market data (equities, NSE/BSE & US stocks, indices, ETFs, crypto, forex, and commodities), quantitative + LLM market analysis via Groq and Google Gemini, side-by-side asset comparison, portfolio & paper-trading management, and curated financial news — built for **Web**, **Mobile (Expo / React Native)**, and **Desktop (Electron)**.

[Live Demo](https://finpulse-ai-bxas.onrender.com) · [Video Walkthrough](docs/finpulse-demo.mp4) · [Design System](DESIGN.md) · [Report a Bug](https://github.com/Vans30m/FinPulse-AI/issues)

</div>

---

## Table of Contents

- [System Overview](#system-overview)
- [Core Platform Capabilities](#core-platform-capabilities)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Directory Structure](#directory-structure)
- [Database Schema](#database-schema)
- [API Reference](#api-reference)
- [AI & Quantitative Workflows](#ai--quantitative-workflows)
- [Authentication & Security Architecture](#authentication--security-architecture)
- [Environment Configuration](#environment-configuration)
- [Local Development Setup](#local-development-setup)
- [Mobile App Setup (Expo)](#mobile-app-setup-expo)
- [Desktop App Build (Electron)](#desktop-app-build-electron)
- [Deployment (Render & GitHub CI)](#deployment-render--github-ci)
- [Automated Testing & QA Architecture](#automated-testing--qa-architecture)
- [License](#license)

---

## System Overview

**Problem Solved:** Individual investors often switch across fragmented tools to track global and Indian (NSE/BSE) markets, read financial statements, run side-by-side asset comparisons, monitor watchlists, test strategies via paper trading, and analyze portfolio risk.

**Architecture Paradigm:** Multi-target repository organized around a shared Express + Prisma backend:

- `finpulse-web/frontend/` — React 19 SPA (Vite + TypeScript + Tailwind CSS + Lightweight Charts + Recharts)
- `finpulse-web/backend/` — Express 5 REST API (Node.js + TypeScript + Prisma ORM v7 + PostgreSQL)
- `finpulse-mobile/` — React Native + Expo SDK 58 mobile application (Expo Router + Zustand + React Query)
- `electron/` — Standalone Electron desktop wrapper loading the web deployment (with Windows NSIS packaging)

---

## Core Platform Capabilities

- **Market Pulse (`/pulse`):** Unified Market Summary & Global Pulse sentiment, 11-sector strength breakdown, Fear & Greed Index, directional Market Compass, AI Pick of the Day, Global Market Movers, Global Market Clocks, live news feed, and SIP/Lumpsum Wealth Calculator.
- **Stock Screener & Asset Research (`/screener`, `/asset/:symbol`):** Global ticker search (`Ctrl+K` command palette & header search), multi-section asset profiles (Overview, Market Data, Valuation, Quarterly/Annual Financial Statements, Shareholding, Technicals, Calendar Events, Analyst Targets), interactive TradingView-compatible OHLCV charts (`lightweight-charts`), and printable HTML research report export.
- **Side-by-Side Asset Comparison (`/comparison`):** Compare any two symbols across asset classes (stocks, indices, ETFs, crypto, forex) with interactive normalized `%` overlay and split candlestick/line charts (`1D`, `5D`, `1M`, `6M`, `YTD`, `1Y`), a live **Metric Lead** scorecard, `Hide N/A` row filtering, category filters, and **CSV export**.
- **Portfolio & Paper Trading Sandbox (`/portfolio`):** Multi-currency holdings management with weighted-average cost merging, partial/full position closing with persisted `bookedPL` realized gains, interactive allocation & historical performance charts, AI Portfolio Advisor health audit, and a `$100,000` virtual paper-trading ledger synced with PostgreSQL.
- **Performance Analytics (`/performance`):** Rolling CAGR comparison against global benchmarks (`^NSEI`, `^GSPC`, `^IXIC`, `GC=F`, `BTC-USD`), multi-factor Benchmark Radar, cumulative return comparison, and AI Performance Coach.
- **Watchlists & AI Rankings (`/watchlist`):** Multi-watchlist organization with real-time Yahoo Finance quote enrichment, custom item notes, and comparative AI Watchlist Rankings.
- **News & Economic Calendar (`/news`):** Market headlines and symbol-specific coverage powered by Google News RSS with Yahoo Finance news fallback, paired with an economic calendar.
- **Account, Sessions & Exports (`/profile`, `/profile/preferences`):** Light/dark theme sync, multi-device session tracking and revocation (max 5 active sessions), 6-digit device PIN security, and formatted portfolio/watchlist exports in **PDF** (`pdfkit`), **Word** (`docx`), **CSV**, and **JSON**.

---

## Architecture

```
+--------------------------------------------------------------------------------+
|                                 CLIENT LAYER                                   |
|                                                                                |
|  +---------------------------+ +-----------------------+ +------------------+  |
|  | Web SPA (finpulse-web)    | | Mobile (finpulse-     | | Electron Desktop |  |
|  | React 19 + Vite 8 + TSX   | | mobile)               | | App (electron/)  |  |
|  | React Router v7           | | Expo SDK 58 + RN 0.88 | | Wraps Web URL /  |  |
|  | TanStack Query v5         | | Expo Router + Zustand | | localhost:5173   |  |
|  | Lightweight Charts        | | Gifted Charts + SVG   | +------------------+  |
|  | Recharts + Framer Motion  | +-----------+-----------+                       |
|  +-------------+-------------+             |                                   |
+----------------|---------------------------|-----------------------------------+
                 |   HTTPS REST (JWT Bearer) |
                 v                           v
+--------------------------------------------------------------------------------+
|                            API LAYER (Express 5)                               |
|                                                                                |
|   /api/auth     /api/ai     /api/asset-details & /charts    /api/portfolio/*   |
|   /api/news     /api/search /api/watchlists/*               /api/profile/*     |
|                                                                                |
|  Middleware Chain:                                                             |
|  [compression] -> [helmet (CSP/COOP/CORP)] -> [cors] -> [express.json]         |
|  -> [globalLimiter (200/15m)] -> [sqlInjectionSanitizer]                       |
|  -> [route limiters: authLimiter (20/15m), searchLimiter (60/1m)]              |
|  -> [protect (strict JWT Bearer verification)]                                 |
+---------------------------------------+----------------------------------------+
                                        |
        +-------------------------------+-------------------------------+
        |                        INTEGRATION LAYER                      |
        |                                                               |
        |  +-------------------+  +-------------------+  +-----------+  |
        |  | Groq API          |  | Google Gemini API |  | Ollama    |  |
        |  | qwen3.8-27b /     |  | gemini-2.5-flash  |  | Optional  |  |
        |  | gpt-oss-120b/20b  |  | (Secondary LLM)   |  | Local LLM |  |
        |  | (Primary LLM)     |  +-------------------+  +-----------+  |
        |  +-------------------+                                        |
        |  +-------------------+  +-------------------+  +-----------+  |
        |  | Yahoo Finance     |  | Google News RSS   |  | Brevo /   |  |
        |  | (yahoo-finance2 + |  | -> Yahoo News     |  | Resend /  |  |
        |  |  direct fallback) |  | Fallback          |  | SMTP      |  |
        |  +-------------------+  +-------------------+  +-----------+  |
        +-------------------------------+-------------------------------+
                                        |
                                        v
                   +-----------------------------------------+
                   |        DATABASE & CACHE LAYER           |
                   |  PostgreSQL (NeonDB) + Prisma ORM v7    |
                   |  @prisma/adapter-pg + ./cache/ Disk     |
                   +-----------------------------------------+
```

---

## Tech Stack

### Web Frontend (`finpulse-web/frontend`)

| Technology | Version | Purpose |
|---|---|---|
| React | `^19.2.6` | Core UI framework |
| TypeScript | `~6.0.2` | Static typing |
| Vite | `^8.0.12` | Build tool & dev server (`/api` proxy to `:3000`) |
| React Router DOM | `^7.15.1` | Client-side routing |
| TanStack React Query | `^5.101.0` | Server-state fetching, caching & prefetching |
| Framer Motion | `^12.40.0` | Route & UI transitions |
| Lightweight Charts | `^4.2.1` | Candlestick, line & overlay price comparison charts |
| Recharts | `^3.8.1` | Portfolio allocation, radar & performance charts |
| Tailwind CSS | `^3.4.17` | Utility-first styling (`dark` class theme) |
| `tailwindcss-animate` | `^1.0.7` | Animation utilities |
| Lucide React | `^0.508.0` | Icon library |
| `@react-oauth/google` | `^0.13.5` | Google OAuth 2.0 sign-in flow |
| React Hot Toast | `^2.6.0` | Toast notifications |

### Mobile App (`finpulse-mobile`)

| Technology | Version | Purpose |
|---|---|---|
| Expo | `~58.0.23` | Cross-platform React Native runtime & CNG |
| Expo Router | `~58.0.30` | File-based native navigation |
| React Native | `0.88.1` | Native iOS & Android UI |
| React | `19.3.0` | Component runtime |
| Zustand | `^5.1.0` | Auth & theme state stores |
| TanStack React Query | `^5.106.1` | API state & background refetching |
| Axios | `^1.21.0` | REST client with Bearer token & 401 interceptors |
| `react-native-gifted-charts` + `react-native-svg` | `^1.4.81` / `15.16.0` | Native portfolio, radar & return charts |
| `expo-secure-store`, `expo-notifications`, `expo-auth-session` | SDK 58 | Secure token storage, alerts & auth sessions |

### Backend API (`finpulse-web/backend`)

| Technology | Version | Purpose |
|---|---|---|
| Node.js | `20.x` (Render) / `22.x` (CI) | Server runtime |
| Express | `^5.2.1` | HTTP REST framework |
| TypeScript | `^7.0.2` | Type checking & compilation (`tsc`) |
| `tsx` | `^4.23.11` | Watch-mode TypeScript dev server |
| `helmet` | `^8.3.0` | Security headers (CSP, COOP, CORP, frameguard) |
| `compression` | `^1.8.1` | Gzip HTTP response compression |
| `cors` | `^2.8.6` | Origin allowlist enforcement |
| `express-rate-limit` | `^8.6.2` | IP rate limiting (global, auth, search) |
| `jsonwebtoken` | `^9.0.3` | JWT access (30d) & refresh (7d) tokens |
| `bcryptjs` | `^3.0.3` | Password hashing (10 salt rounds) |
| `axios` | `^1.19.0` | External LLM, Yahoo, and RSS HTTP requests |
| `yahoo-finance2` | `^4.0.1` | Quotes, `quoteSummary`, charts, timeseries & search |
| `rss-parser` | `^3.13.0` | Google News RSS parsing |
| `docx` | `^9.9.0` | Formatted Word (`.docx`) report export |
| `pdfkit` | `^0.20.2` | Formatted PDF (`.pdf`) report export |
| `nodemailer` | `^9.0.5` | SMTP fallback mail transport |
| `dotenv` | `^17.4.2` | Environment loading |

### Database & ORM

| Technology | Version | Purpose |
|---|---|---|
| PostgreSQL | Hosted on NeonDB | Relational cloud database |
| Prisma ORM + `@prisma/adapter-pg` | `^7.9.1` | Schema management & pg-adapter query client |
| `pg` | `^8.22.0` | PostgreSQL connection pool driver |

### AI / LLM & Quantitative Engine

| Tier / Engine | Provider / Model | Role |
|---|---|---|
| **Tier 1 (Primary LLM)** | Groq API (`qwen/qwen3.8-27b` -> `openai/gpt-oss-120b` -> `openai/gpt-oss-20b`, or `GROQ_MODEL`) | Rate-budgeted primary LLM with key & model rotation |
| **Tier 2 (Secondary LLM)** | Google Gemini API (`gemini-2.5-flash` or `GEMINI_MODEL`) | Automatic failover across `GEMINI_API_KEY` and `GEMINI_API_KEY_SECONDARY` |
| **Tier 3 (Optional Local LLM)** | Ollama (`/v1/chat/completions`, default `qwen2.5`) | Self-hosted fallback when `OLLAMA_BASE_URL` is configured |
| **Tier 4 (Always-On Quantitative)** | `utils/marketQuant.ts` + stale disk cache | Deterministic metrics computed from live Yahoo Finance telemetry & OHLCV bars |

---

## Directory Structure

```
FinPulse-AI/
├── .github/
│   └── workflows/
│       └── ci.yml                             # GitHub Actions CI (backend build/test + frontend lint/build/test)
├── docs/
│   └── finpulse-demo.mp4                      # Product walkthrough video
├── electron/                                  # Standalone Electron desktop wrapper
│   ├── main.js                                # BrowserWindow -> loads FINPULSE_URL / production URL / localhost
│   ├── fp-icon.ico                            # Windows desktop app icon
│   └── package.json                           # Electron 43 + electron-builder NSIS config
├── stitch-reference/                          # 20 UI design reference screenshots
├── DESIGN.md                                  # Design system tokens, typography & layout specs
├── render.yaml                                # Render IaC Blueprint (backend + frontend static site)
├── LICENSE                                    # Apache License 2.0
├── README.md                                  # Project documentation
│
├── finpulse-mobile/                           # Expo SDK 58 / React Native mobile app
│   ├── app/                                   # Expo Router screens (_layout, index, (auth)/*, market/[symbol], ...)
│   ├── assets/                                # App icons & splash assets
│   ├── src/
│   │   ├── components/                        # news, performance, portfolio, profile, pulse, screener, watchlist
│   │   ├── config/                            # api.ts (Axios + Bearer interceptor), queryClient.ts
│   │   ├── hooks/                             # useNetworkStatus.ts
│   │   ├── services/                          # Auth, AI intelligence, alerts, market, portfolio & watchlist services
│   │   ├── store/                             # Zustand stores (useAuthStore.ts, useThemeStore.ts)
│   │   └── theme/                             # colors.ts
│   ├── AGENTS.md                              # Expo / React Native engineering guidelines
│   ├── app.json                               # Expo config (com.finpulse.ai)
│   ├── eas.json                               # EAS APK & App Bundle build profiles
│   └── package.json
│
└── finpulse-web/
    ├── backend/                               # Express 5 + Prisma 7 REST API
    │   ├── prisma/
    │   │   └── schema.prisma                  # PostgreSQL schema (13 models, 7 enums)
    │   ├── prisma.config.ts                   # Prisma datasource & migrations config
    │   ├── src/
    │   │   ├── index.ts                       # Bootstrap, Helmet/CORS/rate-limit middleware & route mounting
    │   │   ├── prisma.ts                      # Singleton PrismaClient with @prisma/adapter-pg
    │   │   ├── routes/
    │   │   │   ├── ai.ts                      # Market brief, drivers, pulse, fear/greed, score, pick-of-day, advisor
    │   │   │   ├── assets.ts                  # Asset details, fundamentals, technicals, charts, timeseries, screener, indices
    │   │   │   ├── auth.ts                    # Google OAuth, OTP register/login, PIN auth, password reset, newsletter
    │   │   │   ├── news.ts                    # Market news, company news & economic calendar
    │   │   │   ├── portfolio.ts               # Holdings CRUD, close/P&L, rolling CAGR, analysis, benchmarks, virtual sync
    │   │   │   ├── profile.ts                 # Profile, preferences, sessions, soft delete, PDF/DOCX/CSV/JSON export
    │   │   │   ├── search.ts                  # Yahoo Finance ticker search (60 req/min rate limit, 1-min cache)
    │   │   │   └── watchlists.ts              # Watchlist & item CRUD, live quote enrichment & AI rankings
    │   │   ├── types/
    │   │   │   └── pdfkit.d.ts
    │   │   └── utils/
    │   │       ├── aiCache.ts                 # Memory (300-entry) + ./cache/ai disk cache, singleflight dedup & stale reads
    │   │       ├── auth.ts                    # Strict JWT Bearer `protect` middleware (requires >=32-char JWT_SECRET)
    │   │       ├── chartFallback.ts           # Deterministic fallback chart data helper
    │   │       ├── llmClient.ts               # Groq -> Gemini -> Ollama gateway + queue/TPM tracker + JSON repair
    │   │       ├── marketQuant.ts             # Quantitative indicators (RSI, MACD, SMA, support/resistance) from OHLCV
    │   │       ├── newsFetcher.ts             # Google News RSS -> Yahoo Finance news fetcher with 3-min 429 cooldown
    │   │       ├── security.ts                # globalLimiter, authLimiter & sqlInjectionSanitizer middleware
    │   │       └── yahooClient.ts             # Shared yahoo-finance2 instance with optional YAHOO_PROXY_URL support
    │   ├── tests/                             # Node built-in test runner suite (34 tests across 5 test files)
    │   ├── package.json
    │   └── tsconfig.json
    │
    └── frontend/                              # React 19 + Vite 8 + TypeScript SPA
        ├── public/                            # _redirects (SPA fallback) & icons.svg
        ├── src/
        │   ├── App.tsx                        # Routes, lazy loading, auth/PIN guard & theme sync
        │   ├── main.tsx                       # QueryClient, Router, OAuth & global Context providers
        │   ├── index.css                      # Global CSS tokens & Tailwind styles
        │   ├── assets/
        │   │   └── Logo.png                   # Brand logo asset
        │   ├── config/
        │   │   └── api.ts                     # API_BASE_URL resolution + apiFetch (65s timeout wrapper)
        │   ├── context/                       # AppDataContext, ChartContext, ThemeContext
        │   ├── components/                    # asset/, charts/, layout/ (header, footer), profile/, ui/ (CommandPalette, StockSearch)
        │   ├── features/
        │   │   ├── auth/                      # AuthPage, LoginModal (Email/OTP, Google OAuth, 6-digit PIN)
        │   │   ├── dashboard/                 # Pulse cards, Watchlist, MarketScreeners, PerformanceComparison + performance/*
        │   │   └── portfolio/                 # PortfolioDashboard, PaperTradingLedger, PaperTradingOrderModal, AIPortfolioAdvisorSection
        │   ├── hooks/                         # useDashboard, useGlobalMarkets, useMarketScreeners
        │   ├── pages/                         # Pulse, StockScreener, AssetDetails, ComparisonPage, News, Profile & legal/info pages
        │   ├── profile/                       # Preferences page, hooks & profileService
        │   ├── services/                      # dashboardService, marketService, portfolioService
        │   └── utils/                         # assetUtils, cache, chartUtils, indicators, logo
        ├── tests/
        │   └── utils.test.ts                  # Frontend utility & cache unit tests (4 tests)
        ├── eslint.config.js
        ├── tailwind.config.ts
        ├── vite.config.ts
        └── package.json
```

---

## Database Schema

PostgreSQL hosted on **NeonDB**, managed with **Prisma ORM v7** (`finpulse-web/backend/prisma/schema.prisma`) across **13 models** and **7 enums**.

### Enums

| Enum | Values |
|---|---|
| `UserRole` | `USER`, `ADMIN` |
| `AuthProvider` | `LOCAL`, `GOOGLE` |
| `UserStatus` | `ACTIVE`, `INACTIVE`, `SUSPENDED`, `PENDING` |
| `PortfolioVisibility` | `PRIVATE`, `PUBLIC`, `SHARED` |
| `AlertType` | `PRICE`, `VOLUME`, `PERCENT_CHANGE` |
| `AlertStatus` | `ACTIVE`, `TRIGGERED`, `MUTED`, `ARCHIVED` |
| `AIModel` | `GEMINI`, `GPT4`, `CLAUDE` |

### Core Models

- **`User` & `Profile`**: Stores credentials (`email`, `passwordHash`, HMAC-SHA256 `devicePin`, Google `providerId`), role/status, investor profile (`riskProfile`, `investmentGoal`, `investmentHorizon`, `experienceLevel`, `preferredExchange`, `baseCurrency`, `taxCountry`), JSON-serialized `preferences`/`notificationSettings`/`connectedAccounts`, and `isDeleted` soft-delete flag.
- **`Session`**: Per-user login sessions tracking `device` (`Windows PC` / `Mobile Device` / `Tablet`), `browser`, `ipAddress`, 7-day `refreshToken`, and `expiresAt` (capped at 5 active sessions per user).
- **`OtpVerification`**: Ephemeral 6-digit OTP records (10-minute TTL) keyed uniquely by `email`.
- **`Holding`**: Real portfolio holdings (`ticker`, `name`, `shares`, `avgCost`, `marketId`, `bookedPL` realized P&L).
- **`VirtualBalance`, `VirtualHolding`, `VirtualTransaction`**: Paper-trading ledger starting at `$100,000.0` virtual cash, supporting `sl` (Stop-Loss), `tp` (Take-Profit), realized `bookedPL`, and unique `(userId, ticker)` holdings.
- **`Watchlist` & `WatchlistItem`**: Named watchlists (auto-creates `"Watchlist 1"` on first fetch) with item `notes`, display `position`, and unique `(watchlistId, symbol)`.
- **`Portfolio`, `Alert`, `AiSession`**: Portfolio visibility metadata, price/volume/percent alert definitions, and persisted AI prompt/response history.

### Entity Relationship Overview

```
User --1:1--> Profile
User --1:N--> Session
User --1:N--> Alert
User --1:N--> Portfolio
User --1:N--> Watchlist --1:N--> WatchlistItem
User --1:N--> AiSession
User --1:N--> Holding
User --1:1--> VirtualBalance     (default $100,000)
User --1:N--> VirtualHolding
User --1:N--> VirtualTransaction
(OtpVerification keyed by unique email, 10-min TTL)
```

---

## API Reference

Default local base URL: `http://localhost:3000` (all API routes except `/` and `/health` are mounted under `/api`).

> **Authentication:** Protected endpoints require `Authorization: Bearer <jwt_token>`. Requests without a valid signed JWT receive `401 Unauthorized`.

### Health

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/` | No | Service status, version (`1.0.0`), and `healthCheck` path |
| `GET` | `/health` | No | Health check returning `status`, `timestamp`, `env`, and `frontendUrl` |

### Authentication — `/api/auth/`

| Method | Endpoint | Body / Params | Auth | Description |
|---|---|---|---|---|
| `POST` | `/api/auth/google-login` | `{ token?, email?, name?, avatar?, providerId? }` | No | Verifies Google `access_token` via Google userinfo API; creates/updates user & returns 30d JWT + `hasPin` |
| `POST` | `/api/auth/register` | `{ email, name?, password }` | No | Sends 6-digit registration OTP (10-min expiry) |
| `POST` | `/api/auth/verify-otp` | `{ email, name?, password, code }` | No | Verifies OTP, hashes password with bcrypt, creates `User` + `Profile`, returns 30d JWT |
| `POST` | `/api/auth/login` | `{ email, password }` | No | Validates password and sends login MFA OTP |
| `POST` | `/api/auth/login-verify-otp` | `{ email, password, code }` | No | Verifies MFA OTP and password; returns `{ hasPin, email }` |
| `POST` | `/api/auth/set-pin` | `{ pin }` (6 digits) | **JWT** | Stores HMAC-SHA256 device PIN and issues 30d JWT |
| `POST` | `/api/auth/verify-pin` | `{ email, pin }` | No | Verifies 6-digit PIN (auto-migrating legacy hashes) and issues 30d JWT |
| `POST` | `/api/auth/forgot-pin` | `{ email }` | No | Emails 6-digit PIN-reset OTP |
| `POST` | `/api/auth/reset-pin-with-otp` | `{ email, code, newPin }` | No | Resets device PIN after OTP check |
| `POST` | `/api/auth/forgot-password` | `{ email }` | No | Emails 6-digit password-reset OTP |
| `POST` | `/api/auth/reset-password` | `{ email, code, newPassword }` | No | Updates password after OTP check |
| `POST` | `/api/auth/subscribe` | `{ email }` | No | Subscribes email to the FinPulse AI Market Brief and dispatches confirmation |
| `POST` | `/api/auth/update-profile` | `{ name, bio? }` | **JWT** | Updates display name and bio for the authenticated user |
| `GET` | `/api/auth/profile-stats/:userId` | `:userId` (must match token) | **JWT** | Multi-currency portfolio summary, active alerts & holdings count (IDOR-guarded) |

### AI Insights — `/api/ai/`

All AI endpoints are GET requests backed by singleflight deduplication, dual-layer disk/memory caching, and real quantitative fallback metrics (`?refresh=true` bypasses cache).

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/ai/market-brief` | No | Market mood, confidence score, 11-sector strength breakdown, risk & daily summary |
| `GET` | `/api/ai/market-drivers` | No | Key macro question, analysis bullets, catalyst event, bullish/bearish factors |
| `GET` | `/api/ai/global-market-pulse` | No | Global sentiment verdict, summary, and top cross-asset insights |
| `GET` | `/api/ai/fear-greed` | No | Quantitative + LLM Fear & Greed score (`0–100`) with yesterday/lastWeek/lastMonth baselines |
| `GET` | `/api/ai/score/:symbol` | No | Stock AI score, sentiment, technicals, valuation highlights & outlook |
| `GET` | `/api/ai/pick-of-the-day` | No | Quote-verified Pick of the Day (`BUY`/`HOLD`, live `currentPrice`, target, stop-loss, risks) |
| `GET` | `/api/ai/portfolio-advisor` | **JWT** | Personalized portfolio health score/grade, diversification, risk analysis & opportunities |

### Assets, Charts & Search — `/api/`

| Method | Endpoint | Query / Path | Auth | Description |
|---|---|---|---|---|
| `GET` | `/api/asset-details/:symbol` | `:symbol` | No | Live quote, `quoteSummary`, historical performance, computed sentiment & news |
| `GET` | `/api/fundamentals/:symbol` | `:symbol` | No | Real-time quote summary, 52-week range, volume & market cap |
| `GET` | `/api/technical/:symbol` | `:symbol` | No | Deterministic technical indicators from OHLCV (RSI, MACD, SMA 50/200, support/resistance) |
| `GET` | `/api/charts/:symbol` | `?range=1y&interval=1d` | No | Historical OHLCV candlestick & volume bars via Yahoo Finance (`chart` + direct fallback) |
| `GET` | `/api/screener/global` | `?type=gainers\|losers` | No | Predefined global day gainers / day losers screener |
| `GET` | `/api/fundamentals-timeseries/:symbol` | `?statement=income\|balance\|cash` | No | Quarterly financial statement timeseries |
| `GET` | `/api/fundamentals-timeseries/cash/:symbol` | `:symbol` | No | Quarterly cash flow timeseries |
| `GET` | `/api/fundamentals-timeseries/valuation/:symbol` | `:symbol` | No | Historical valuation multiples timeseries |
| `GET` | `/api/market-data/:symbol` | `:symbol` | No | Lightweight 1d market quote snapshot |
| `GET` | `/api/global-indices` | — | No | Benchmark indices snapshot (Nifty 50, BSE Sensex, Nifty Bank, Nifty IT, S&P 500, Nasdaq, Dow, Russell 2000, FTSE 100) |
| `GET` | `/api/stock-sentiment/:symbol` | `:symbol` | No | Rule-based multi-factor stock sentiment score & drivers |
| `GET` | `/api/search` | `?q=<query>` | No | Symbol lookup via Yahoo Finance (`60 req/min` limit, 1-min cache, max 15 quotes) |

### News & Calendar — `/api/`

| Method | Endpoint | Query / Path | Auth | Description |
|---|---|---|---|---|
| `GET` | `/api/news` | — | No | Market news via Google Business News RSS -> Yahoo Finance news fallback |
| `GET` | `/api/news/google` | — | No | Market news RSS feed alias |
| `GET` | `/api/company-news/:symbol` | `:symbol` | No | Symbol-specific news via Google News RSS -> Yahoo Finance fallback (10 items) |
| `GET` | `/api/economic-calendar` | `?date=YYYY-MM-DD` | No | Seed-deterministic economic calendar events by date |

### Portfolio & Paper Trading — `/api/portfolio/*` (JWT Required)

| Method | Endpoint | Body / Query | Description |
|---|---|---|---|
| `GET` | `/api/portfolio/holdings` | `?onlyVirtual=bool&virtualTickers=...` | Holdings grouped by market section with live Yahoo quotes & FX conversion |
| `POST` | `/api/portfolio/holdings` | `{ ticker, name, shares, avgCost, marketId }` | Adds or merges holding (recalculates weighted average cost) |
| `POST` | `/api/portfolio/holdings/:id/close` | `{ sharesToClose, closePrice }` | Partially or fully closes position and accumulates `bookedPL` |
| `DELETE` | `/api/portfolio/holdings/:id` | — | Deletes a holding |
| `PATCH` | `/api/portfolio/holdings/:id/reset-booked-pl` | — | Resets `bookedPL` on a holding |
| `GET` | `/api/portfolio/rolling-cagr` | `?timeframe=1Y\|3Y\|5Y\|MAX` | Monthly rolling CAGR series vs benchmark indices |
| `GET` | `/api/portfolio/analysis` | — | Portfolio Sharpe ratio, annualized volatility, max drawdown & radar metrics |
| `GET` | `/api/portfolio/benchmark-comparison` | `?benchmark=^GSPC` | Normalized cumulative portfolio return vs selected benchmark |
| `GET` | `/api/portfolio/benchmarks` | — | Benchmark index quotes and historical return curves |
| `GET` | `/api/portfolio/virtual` | — | Fetches virtual paper-trading balance, holdings & transaction history |
| `POST` | `/api/portfolio/virtual/sync` | `{ balance, holdings, transactions }` | Persists client paper-trading state to PostgreSQL |

### Watchlists — `/api/watchlists*` (JWT Required)

| Method | Endpoint | Body | Description |
|---|---|---|---|
| `GET` | `/api/watchlists` | — | All user watchlists with live quote enrichment (auto-creates `"Watchlist 1"` if empty) |
| `POST` | `/api/watchlists` | `{ name?, isFavorite?, tags? }` | Creates a new watchlist |
| `PATCH` | `/api/watchlists/:id` | `{ name }` | Renames an owned watchlist |
| `DELETE` | `/api/watchlists/:id` | — | Deletes an owned watchlist and its items |
| `POST` | `/api/watchlists/:listId/items` | `{ symbol, notes? }` | Adds/updates ticker (`^[A-Z0-9.\-=^&]{1,20}$`) with live quote |
| `PUT` | `/api/watchlists/items/:itemId` | `{ notes }` | Updates item notes |
| `DELETE` | `/api/watchlists/items/:itemId` | — | Removes an item from a watchlist |
| `GET` | `/api/watchlists/:id/ai-rankings` | `?refresh=true` | Comparative AI + quantitative ranking across tickers in the watchlist |

### Profile & Exports — `/api/profile*` (JWT Required)

| Method | Endpoint | Body / Query | Description |
|---|---|---|---|
| `GET` | `/api/profile` | — | Returns user profile, parsed preferences, updates `lastLogin`, and records device session |
| `PUT` | `/api/profile` | Profile fields | Updates personal, regional, and investor-profile fields |
| `PUT` | `/api/profile/avatar` | `{ avatar }` | Updates avatar URL |
| `PUT` | `/api/profile/preferences` | `{ preferences, notificationSettings }` | Updates JSON preference blobs |
| `PUT` | `/api/profile/change-password` | `{ currentPassword, newPassword }` | Verifies current password, updates hash, invalidates all sessions |
| `GET` | `/api/profile/sessions` | — | Lists active sessions for the user |
| `DELETE` | `/api/profile/session/:id` | — | Revokes a single session |
| `DELETE` | `/api/profile/sessions` | — | Revokes all other sessions |
| `DELETE` | `/api/profile` | — | Soft-deletes account (`isDeleted = true`) and clears sessions |
| `GET` | `/api/profile/watchlist-summary` | — | Asset-class breakdown across all watchlists |
| `GET` | `/api/profile/export` | `?format=pdf\|docx\|csv\|json` | Exports portfolio holdings & watchlists as PDF, Word, CSV, or JSON |

---

## AI & Quantitative Workflows

### 1. Multi-Tier LLM Gateway (`src/utils/llmClient.ts`)

```
Incoming AI Request
       |
       v
[Dual Cache Check: Memory (300 max) -> Disk (./cache/ai/)] -- HIT --> Return cached JSON
       |
     MISS (coalesced via singleflight `withInFlightDedup`)
       |
       +--> 1. Groq API (Primary, serialized queue + proactive TPM/RPM header tracker)
       |       Models: GROQ_MODEL -> qwen/qwen3.8-27b -> openai/gpt-oss-120b -> openai/gpt-oss-20b
       |       Keys: GROQ_API_KEY -> GROQ_API_KEY_SECONDARY (15s timeout, max 1024 output tokens)
       |
       +--> 2. Google Gemini API (Secondary fallback)
       |       Model: GEMINI_MODEL (default gemini-2.5-flash, 15s timeout)
       |       Keys: GEMINI_API_KEY -> GEMINI_API_KEY_SECONDARY (5-min rate-limit cooldown)
       |
       +--> 3. Ollama (Tertiary optional local fallback via OLLAMA_BASE_URL)
       |
       +--> 4. Live Quantitative Analysis Engine (`marketQuant.ts` + stale disk cache)
               Computes mood, confidence, Fear & Greed (VIX + 50d SMA), RSI(14),
               MACD(12,26,9), SMA 50/200, and 20-day support/resistance from real Yahoo data.
```

### 2. JSON Extraction & Repair Pipeline

LLM responses pass through a deterministic 3-step parser in `llmClient.ts`:
1. **`extractJSON(raw)`**: Strips `<think>...</think>` blocks and markdown code fences, scans balanced `{...}` / `[...]` spans, keeps the final valid block, and cleans ellipses / trailing commas.
2. **`repairJSON(str)`**: Closes truncated strings, brackets, and braces cleanly when an upstream response hits output limits.
3. **`safeParseLLMJSON(raw)`**: Parses extracted JSON directly, falling back to `repairJSON` before returning `null` to trigger tier failover.

### 3. Caching & Deduplication Layers

| Cache Scope | Backing Store | TTL / Cap |
|---|---|---|
| AI responses (`aiCache.ts`) | Memory (max 300) + Disk (`./cache/ai/`) | 24h LLM / 10m quant (`AI_CACHE_TTL_MS`), plus stale fallback |
| Asset profiles (`assets.ts`) | Memory + Disk (`./cache/`) | 12h asset details, 5m performance/sentiment, 2m fundamentals, 60s indices |
| News feeds (`newsFetcher.ts`) | Dual AI cache | 5m market headlines, 15m company news (3m cooldown on RSS 429/503) |
| Symbol search (`search.ts`) | Memory Map | 1m TTL, max 500 queries |
| Portfolio quotes (`portfolio.ts`) | Memory Map | 30s ticker quotes, 5m FX rate cache |

---

## Authentication & Security Architecture

| Layer | Mechanism | Details |
|---|---|---|
| **Startup Secret Validation** | `JWT_SECRET` guard | Server exits immediately if `JWT_SECRET` is missing or `< 32` chars (`src/utils/auth.ts`) |
| **Strict Bearer Auth** | `protect` middleware | Verifies `Authorization: Bearer <token>` only (`X-User-Id` fallback removed) |
| **PIN & Password Crypto** | `bcryptjs` + HMAC-SHA256 | Passwords hashed with 10 salt rounds; 6-digit PINs hashed via `HMAC-SHA256(pin, JWT_SECRET)` with auto-migration |
| **Google OAuth Verification** | Server-side token check | `/api/auth/google-login` verifies access tokens directly against Google's `userinfo` endpoint |
| **HTTP Security Headers** | `helmet` (`^8.3.0`) | Configures CSP directives, `frame-ancestors: 'none'`, `COOP`, and `CORP` |
| **Rate Limiting** | `express-rate-limit` | Global: `200 req / 15 min`; Auth routes: `20 req / 15 min`; Search: `60 req / 1 min` |
| **SQL Injection Sanitizer** | Custom middleware | Inspects `body`, `query`, and `params` for common SQL injection signatures |
| **CORS Origin Allowlist** | Origin verification | Permits `localhost` ports in dev and comma-separated `FRONTEND_URL` origins in production |
| **Ticker Prompt-Injection Guard** | Regex validation | Watchlist symbols validated against `^[A-Z0-9.\-=^&]{1,20}$` |
| **IDOR & Session Limits** | Ownership checks | Route queries scope by `req.userId`, `:userId` param checks enforce identity, and users are capped at 5 sessions |
| **Proxy Trust & Timeouts** | Render + client safety | `trust proxy = 1`, `65s` HTTP keep-alive timeout, and `65s` `AbortController` in frontend `apiFetch` |

---

## Environment Configuration

### Backend (`finpulse-web/backend/.env`)

| Variable | Required | Description | Example |
|---|---|---|---|
| `DATABASE_URL` | **Required** | PostgreSQL / NeonDB connection string | `postgresql://user:pass@host/db?sslmode=verify-full` |
| `JWT_SECRET` | **Required** | Signing key (`>= 32` characters) | `<random-64-char-hex-string>` |
| `GROQ_API_KEY` | Recommended | Primary Groq LLM API key | `gsk_...` |
| `GROQ_API_KEY_SECONDARY` | Optional | Secondary Groq key for failover | `gsk_...` |
| `GROQ_MODEL` | Optional | Override default Groq model (`qwen/qwen3.8-27b`) | `qwen/qwen3.8-27b` |
| `GEMINI_API_KEY` | Recommended | Secondary Gemini LLM API key | `AIzaSy...` |
| `GEMINI_API_KEY_SECONDARY` | Optional | Secondary Gemini key for failover | `AIzaSy...` |
| `GEMINI_MODEL` | Optional | Override default Gemini model (`gemini-2.5-flash`) | `gemini-2.5-flash` |
| `OLLAMA_BASE_URL` | Optional | Local/self-hosted Ollama base URL | `http://localhost:11434` |
| `OLLAMA_MODEL` | Optional | Ollama model name (default: `qwen2.5`) | `qwen2.5` |
| `OLLAMA_API_KEY` | Optional | Bearer token if Ollama is secured | — |
| `YAHOO_PROXY_URL` | Optional | HTTP proxy endpoint for `yahoo-finance2` requests | — |
| `BREVO_API_KEY` | Recommended | Brevo transactional email key (OTP & reset emails) | `xkeysib-...` |
| `SENDER_EMAIL` | Optional | Brevo sender email (default: `afinpulse@gmail.com`) | `afinpulse@gmail.com` |
| `RESEND_API_KEY` | Optional | Resend API key (secondary email fallback) | `re_...` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE` | Optional | Nodemailer SMTP fallback configuration | `smtp.gmail.com` / `465` / `true` |
| `PORT` | Optional | Server port (default: `3000`) | `3000` |
| `FRONTEND_URL` | Optional (Prod) | Comma-separated allowed CORS origins | `https://finpulse-ai-bxas.onrender.com` |
| `NODE_ENV` | Optional | `development` or `production` | `production` |
| `AI_CACHE_TTL_MS` | Optional | AI cache TTL in milliseconds (default: `86400000`) | `86400000` |

### Frontend (`finpulse-web/frontend/.env`)

| Variable | Required | Description | Example |
|---|---|---|---|
| `VITE_API_URL` | Production | Backend base URL without trailing slash (injected in Render) | `https://finpulse-backend.onrender.com` |
| `VITE_BACKEND_URL` | Local Dev (Optional) | Local fallback URL (Vite dev proxy handles `/api` to `:3000` when unset) | `http://localhost:3000` |
| `VITE_EMAILJS_PUBLIC_KEY` | Optional | Client-side EmailJS public key | — |
| `VITE_EMAILJS_SERVICE_ID` | Optional | EmailJS service ID | — |
| `VITE_EMAILJS_WELCOME_TEMPLATE_ID` | Optional | EmailJS welcome template ID | — |
| `VITE_EMAILJS_MARKET_BRIEF_TEMPLATE_ID` | Optional | EmailJS newsletter confirmation template ID | — |

### Mobile (`finpulse-mobile/.env`) & Electron (`electron/main.js`)

| File / Target | Variable | Purpose | Default / Example |
|---|---|---|---|
| `finpulse-mobile/.env` | `EXPO_PUBLIC_API_URL` | Backend `/api` base URL for mobile client | `http://localhost:3000/api` |
| `electron/main.js` | `FINPULSE_URL` | Override desktop wrapper target URL | `https://finpulse-ai-bxas.onrender.com` |

---

## Local Development Setup

### Prerequisites

- **Node.js** `20.x` or `22.x` (CI runs Node 22)
- **PostgreSQL** database (local or serverless [NeonDB](https://neon.tech))

### 1. Clone & Start Backend

```bash
git clone https://github.com/Vans30m/FinPulse-AI.git
cd FinPulse-AI/finpulse-web/backend

# Configure environment variables (DATABASE_URL, JWT_SECRET >= 32 chars, LLM & mail keys)
# Install dependencies (runs `prisma generate` via postinstall)
npm install

# Push or apply database migrations
npx prisma migrate dev --name init

# Start backend with hot reload -> http://localhost:3000
npm run dev
```

### 2. Start Web Frontend

```bash
cd finpulse-web/frontend
npm install

# Vite proxies /api requests to http://localhost:3000 automatically
npm run dev
# -> App available at http://localhost:5173
```

### 3. Verify API & UI

```bash
curl http://localhost:3000/health
curl "http://localhost:3000/api/search?q=AAPL"
curl http://localhost:3000/api/ai/market-brief
```

---

## Mobile App Setup (Expo)

The React Native / Expo app resides in `finpulse-mobile/`:

```bash
cd finpulse-mobile
npm install

# Start Expo dev server (set EXPO_PUBLIC_API_URL in .env)
npx expo start
# Targets: npm run android | npm run ios | npm run web
```

Cloud builds via Expo EAS are configured in [`finpulse-mobile/eas.json`](finpulse-mobile/eas.json) (`development`, `preview` APK, and `production` Android App Bundle profiles).

---

## Desktop App Build (Electron)

The standalone desktop wrapper lives at the repository root in `electron/`:

```bash
cd electron
npm install

# Launch desktop window (set NODE_ENV=development to point at http://localhost:5173,
# or FINPULSE_URL=<url> for a custom host; defaults to https://finpulse-ai-bxas.onrender.com)
npm start

# Package Windows NSIS installer -> electron/release/
npm run dist
```

---

## Deployment (Render & GitHub CI)

### Render Blueprint (`render.yaml`)

Connecting the repository as a **Render Blueprint** provisions two services automatically:

| Service | Name | Runtime | Root Directory | Build / Start |
|---|---|---|---|---|
| Backend API | `finpulse-backend` | Node (`NODE_VERSION=20`, Ohio) | `finpulse-web/backend` | `npm install && npm run build` / `npm start` |
| Frontend SPA | `finpulse-frontend` | Static Site (`/* -> /index.html`) | `finpulse-web/frontend` | `npm install && npm run build` (`./dist`) |

`render.yaml` automatically wires `FRONTEND_URL` on the backend and `VITE_API_URL` on the frontend to each service's `RENDER_EXTERNAL_URL` and auto-generates `JWT_SECRET`. Set secret keys (`DATABASE_URL`, `GROQ_API_KEY`, `GEMINI_API_KEY`, mail credentials, etc.) in the Render dashboard.

### GitHub Actions CI (`.github/workflows/ci.yml`)

Every push or pull request targeting `main` runs two parallel jobs on Node `22`:
- **Backend Build & Test:** `npm ci` -> `npm run build` (`tsc`) -> `npm test`
- **Frontend Lint, Build & Test:** `npm ci` -> `npm run lint` -> `npm run build` (`tsc -b && vite build`) -> `npm test`

---

## Automated Testing & QA Architecture

FinPulse AI uses Node.js's built-in test runner (`node --test` + `node:assert/strict`) with zero external test framework dependencies and isolated offline test harnesses.

### Running Tests

```bash
# Backend test suite (34 tests across 23 suites)
cd finpulse-web/backend
npm test

# Frontend test suite (4 tests across 2 suites)
cd finpulse-web/frontend
npm test
```

### Suite Breakdown

| Package / File | Coverage Focus | Scenarios | Status |
|---|---|:---:|:---:|
| [`finpulse-web/backend/tests/auth.test.js`](finpulse-web/backend/tests/auth.test.js) | JWT issuance/expiry/tampering, bcrypt salting, HMAC-SHA256 PIN verification, refresh rotation/reuse & session FIFO cap | 12 | **Pass** |
| [`finpulse-web/backend/tests/rbac.test.js`](finpulse-web/backend/tests/rbac.test.js) | Role-based `403` enforcement, `401` unauthenticated blocks, multi-tenant IDOR isolation & privilege-escalation defense | 5 | **Pass** |
| [`finpulse-web/backend/tests/business_logic.test.js`](finpulse-web/backend/tests/business_logic.test.js) | Trade bounds, watchlist uniqueness, weighted avg cost & booked P&L calculation, alert state machine | 5 | **Pass** |
| [`finpulse-web/backend/tests/security_audit.test.js`](finpulse-web/backend/tests/security_audit.test.js) | IDOR defense, SQL/NoSQL injection sanitizer, XSS/CSP headers, CSV formula injection (CWE-1236) & PII redaction | 7 | **Pass** |
| [`finpulse-web/backend/tests/api_health.test.js`](finpulse-web/backend/tests/api_health.test.js) | `GET /` & `GET /health`, structured JSON `404` responses, quote timeout fallback & non-blocking email dispatch | 5 | **Pass** |
| [`finpulse-web/frontend/tests/utils.test.ts`](finpulse-web/frontend/tests/utils.test.ts) | `resolveAssetType`, `isIndexSymbol` classification, and `pageCache` TTL/eviction behavior | 4 | **Pass** |
| **Total Verified** | **Backend + Frontend Automated Suites** | **38** | **38 / 38 (100%)** |

---

## License

This project is licensed under the **Apache License 2.0** — see [LICENSE](LICENSE) for full terms (`finpulse-mobile/` retains its Expo scaffold [MIT license](finpulse-mobile/LICENSE)).

---

## Disclaimer

**Informational & Educational Use Only.** FinPulse AI provides market data, quantitative metrics, charts, news summaries, and portfolio/paper-trading tools strictly for informational and educational purposes. It is not a registered investment advisor or broker-dealer in any jurisdiction. Market feeds may be delayed or incomplete; always verify independently and consult a qualified financial advisor before making investment decisions.

---

<div align="center">

Built by the **FinPulse AI** team · [Web App](https://finpulse-ai-bxas.onrender.com)

</div>
