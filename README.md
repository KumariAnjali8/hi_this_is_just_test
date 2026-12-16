# SubTrack

SubTrack is a subscription-tracking web application for keeping recurring services, renewal dates, and estimated spending in one place. Users can organize subscriptions, review upcoming and overdue renewals, record a payment manually, and inspect spending summaries. SubTrack does not charge payment methods or cancel subscriptions with providers.

## Features and functionality

- Account registration and sign-in using password hashing and JWT authentication.
- Authenticated, user-scoped subscription management: create, view, edit, filter, and delete records.
- Subscription categories including Entertainment, Streaming, Finance, Productivity, Utilities, Health, and Other.
- Renewal date tracking, upcoming and overdue renewal lists, and cancellation review reminders.
- Cancellation status tracking. A cancellation must still be completed directly with the subscription provider.
- A **Paid** action that records a payment date and amount in SubTrack and advances the next renewal date.
- Notifications for renewal and cancellation reminders.
- Dashboard and analytics with cycle-normalized spending estimates, category breakdowns, and currency grouping.
- Public landing page with an interactive sample dashboard. Demo changes are temporary local UI state and are not sent to MongoDB.
- Responsive layouts for desktop and mobile screens.

## Technologies used

- **Frontend:** React 18, Vite, React Router, Axios, Recharts, Tailwind CSS/PostCSS.
- **Backend:** Node.js, Express 4, Mongoose 9.
- **Database:** MongoDB.
- **Authentication:** JSON Web Tokens (`jsonwebtoken`) and `bcryptjs`.

## Application architecture

SubTrack uses a MERN-style client/API/database architecture:

1. The React single-page application renders the landing page, authentication screens, subscription pages, notifications, and analytics.
2. The frontend calls the Express REST API. During development, Vite proxies `/api` requests to `http://localhost:5000`.
3. Express routers validate requests and enforce JWT authentication for protected routes. Subscription queries are scoped to the signed-in user.
4. Mongoose models persist users, subscriptions, and notifications in MongoDB.

Main API groups:

- `/api/auth` — registration, login, and current-user information.
- `/api/subscriptions` — subscription CRUD, cancellation status, reminders, and manual payment records.
- `/api/dashboard` — summary, analytics, and upcoming/overdue renewals.
- `/api/notifications` — notification listing and read status.

## Setup and installation

### Prerequisites

- Node.js 20.19 or later and npm.
- A MongoDB instance or MongoDB Atlas database.

### Configure environment variables

Create a local `backend/.env` file with your own database URI and a long, random JWT secret:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/subtrack
JWT_SECRET=replace-with-a-long-random-secret-at-least-32-characters
JWT_EXPIRES_IN=1h
CLIENT_ORIGIN=http://localhost:5173
```

The app requires `MONGODB_URI` and a `JWT_SECRET` of at least 32 characters to start. Keep `.env` files private and never commit real credentials. If credentials have been shared or committed, rotate them.

The frontend defaults to the Vite `/api` proxy, so a separate frontend environment file is not required for local development. If using a separately hosted API, set `VITE_API_URL` in `frontend/.env` to its base URL.

### Install dependencies

In separate terminals, from the project root:

```powershell
cd backend
npm install
```

```powershell
cd frontend
npm install
```

## Run the application

Start the backend first:

```powershell
cd backend
npm run dev
```

Then start the frontend in another terminal:

```powershell
cd frontend
npm run dev
```

Open the local address printed by Vite (normally [http://localhost:5173](http://localhost:5173)). The API listens on port 5000 by default. Register or sign in to use protected subscription and dashboard pages; the landing page's sample demo works without an account.

To create a production frontend build:

```powershell
cd frontend
npm run build
```

## Screenshots and short demonstration

No screenshot files are currently included in this repository. For a quick demonstration:

1. Open the landing page and scroll to **Try SubTrack, risk-free**.
2. Add or cancel a sample item. The demo displays a notice that its changes stay local and do not modify an account or database.
3. Register or sign in, then add a subscription from **My subscriptions**.
4. On the subscription list, use **Paid** to record a payment in SubTrack or **Cancel** to schedule cancellation tracking. Neither action charges a payment method nor cancels through the provider.
5. Open the dashboard to review spending estimates and renewals.

## AI development experience

Development was assisted through GitHub Copilot and Code0 in VS Code:
 requirements were provided in task-sized requests, existing modules were inspected before edits, and changes were checked with builds or syntax checks where appropriate. AI-generated changes were reviewed and integrated into the project rather than treated as verified automatically.

Examples of development tasks assisted by Code0:

1. Implemented the authentication flow, including password hashing, JWTs, and protected API routes.
2. Built subscription CRUD flows with ownership checks, search/filter behavior, and the React management UI.
3. Added renewal-date tracking, cancellation status controls, and reminder/notification features.
4. Implemented dashboard summaries and analytics views for recurring-spend estimates.
5. Added the public landing page's local-only sample demo and the subscription-list category, Cancel, and Paid controls.

## Validation

The frontend production build can be checked with `npm run build` in `frontend`. Backend source files can be syntax-checked with Node.js. Authentication API tests are available through `npm test` in `backend`.
