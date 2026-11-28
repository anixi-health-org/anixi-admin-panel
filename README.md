# Anixi Health: Admin Panel

The **Admin Panel** is the internal operations console for the [Anixi Health](https://anixihealth.com) ecosystem: a complete chronic-care platform built for Africa. It is used by the Anixi operations team to verify clinicians, publish health-education content to condition communities, manage users, and monitor platform activity across all three connected portals.

This panel is part of a three-portal ecosystem:

| Surface | Audience | Stack |
| --- | --- | --- |
| **Admin Panel** (this repo) | Anixi operations team | Angular |
| Doctor Portal | Doctors & caregivers | React + CRA |
| Mobile app | Patients / Warriors | React Native (Expo) |

---

## Table of contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Available scripts](#available-scripts)
- [Project structure](#project-structure)
- [Authentication & access control](#authentication--access-control)
- [Deployment](#deployment)
- [Branching & workflow](#branching--workflow)
- [Troubleshooting](#troubleshooting)

---

## Features

- **Operations dashboard**: key platform metrics visualised with ECharts (`ngx-echarts`).
- **Doctor verification**: review submitted applications, inspect supporting documents in an in-app PDF viewer, and approve or reject clinicians through a streamlined workflow.
- **Content management**: author, preview, and publish health-education articles/posts to the right condition communities.
- **User management**: browse and manage platform users.
- **Secure admin login**: sign-in against the Django API, with optional two-step sign-in.

## Tech stack

- **Framework:** [Angular 21](https://angular.dev/) (standalone bootstrap + NgModules)
- **Language:** TypeScript 5.9
- **UI library:** [ng-zorro-antd 21](https://ng.ant.design/) (Ant Design for Angular)
- **Styling:** Tailwind CSS 4 (via `@tailwindcss/postcss`) + component CSS
- **Backend / data:** the Anixi Django API (JWT). No Firebase Auth or Firestore.
- **Charts:** ECharts 6 + `ngx-echarts`
- **Icons:** `lucide-angular`
- **Text utilities:** `linkifyjs` / `linkify-html`

## Prerequisites

- **Node.js 20 LTS** (Angular 21 requires a modern Node runtime)
- **npm 9+**
- **Angular CLI 21**: `npm install -g @angular/cli` (optional; scripts use the local CLI)
- A running Anixi API: production `https://api.anixihealth.com`, or a local one (`python manage.py runserver` on `http://127.0.0.1:8000`)

## Getting started

```bash
# 1. Install dependencies
npm install

# 2. Start the dev server (http://localhost:4200)
npm start

# 3. Create a production build (output in dist/)
npm run build
```

The dev server runs on **http://localhost:4200** and reloads on save. It uses `src/environments/environment.development.ts`, which points at the local API on `http://127.0.0.1:8000`. Start the backend first (see `anixi-backend/README.md`).

To sign in on a fresh local database, create an ops admin on the backend:

```bash
python manage.py create_ops_admin --email you@example.com --name "Your Name"
```

It prints a one-time setup link. The backend must allow `http://localhost:4200` in `CORS_ALLOWED_ORIGINS` (the default `.env.example` does).

## Configuration

Environment configuration lives in `src/environments/`:

- `environment.ts`: production config
- `environment.development.ts`: local development config

Each file exports the API URL and a default content author:

```ts
export const environment = {
  production: false,
  // Base URL of the Django API, no trailing slash
  apiUrl: 'http://127.0.0.1:8000',
  // Default content author when no session is present
  ADMIN_USER_ID: '…',
};
```

To point the panel at another API (for example a staging server), change `apiUrl` in the matching file. There are no secrets in these files: they are bundled into the client. Access is enforced by the API, not by the client.

## Available scripts

| Script | Description |
| --- | --- |
| `npm start` | Start the Angular dev server on port 4200 |
| `npm run build` | Produce a production build in `dist/` |
| `npm run watch` | Rebuild continuously using the development configuration |
| `npm test` | Run unit tests with Karma + Jasmine |

## Project structure

```
src/
├── main.ts                    # Bootstrap
├── environments/              # API URL per build
└── app/
    ├── app.module.ts          # Root module
    ├── app-routing.module.ts  # Root routes
    ├── pages/                 # Feature pages
    │   ├── login/             # Two-column auth screen
    │   ├── dashboard/         # Metrics & charts
    │   ├── doctor-verification/  # Verification queue
    │   ├── application-details/  # Single application review
    │   ├── content/           # Article/post management
    │   ├── users/             # User management
    │   ├── pdf-viewer/        # In-app document viewer
    │   └── admin-panel/       # Shell / layout
    ├── components/            # Shared components (cards, brand logo, profile menu)
    ├── services/             # auth, Django API client, post services
    ├── guards/               # Route guards
    ├── models/               # Data models
    ├── pipes/                # Custom pipes (post title, linkify)
    └── utils/                # Helpers
```

## Authentication & access control

- Sign-in goes through the Django API: `POST /api/v1/auth/login/` returns a JWT, sent on later requests (`services/auth.service.ts` and `services/django-api.service.ts`).
- Two-step sign-in is supported. If the account has it turned on (or its role is in the backend's `MFA_REQUIRED_ROLES`), the login screen asks for the authenticator code after the password.
- Roles and permissions are enforced by the API. The panel only hides what the account may not use.
- Route guards under `app/guards/` protect authenticated areas of the panel.

## Deployment

The panel deploys to **Vercel** as an Angular production build.

- **Build command:** `npm run build`
- **Output directory:** `dist/anixi-admin-panel/browser` (Angular application build output)

Notes:

- **Component style budgets**: configured in `angular.json` (`anyComponentStyle`: 8 kB warning / 12 kB error). Rich pages such as the login screen may approach the warning threshold; adjust the budget if a legitimately styled component exceeds it.

## Branching & workflow

- `main`: production / deploy branch.
- `dev`: active development branch.
- Feature branches are merged via pull request into `dev`, then promoted to `main`.

## Troubleshooting

- **Build fails on a CSS budget**: reduce the component's stylesheet size or raise the `anyComponentStyle` budget in `angular.json`.
- **Login rejected for a valid account:** confirm the account exists on the API you are pointed at (`apiUrl`) and has an admin role. A network or CORS error means the API is not running or does not allow `http://localhost:4200`.
- **`No space left on device` during builds**: clear caches: `rm -rf .angular dist && npm cache clean --force`.
