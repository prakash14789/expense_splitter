# Expense Splitter

A full-stack MERN app for splitting shared bills, tracking personal daily expenses, and verifying settlements.

## Features
- **User accounts (JWT auth):** Register, sign in, and keep groups & personal expenses scoped to your account
- **Invite links:** Create a group, share its invite link (`/?invite=<code>`), and let registered users join
- **Equal & custom splits:** Split bills equally or assign exact per-person amounts (stored as integer paise)
- **Two-step settlement verification:** Debtors send a payment acknowledgement; receivers verify and mark it received
- **Activity monitor:** Audit log of group creation, invite joins, expense changes, and payment confirmations
- **Personal expense tracker:** Log daily expenses by category with today, monthly, and average daily spend analytics
- **Responsive UI:** Designed for both desktop and mobile screens

## Tech stack
MongoDB, Mongoose, Express 5, React 19, Vite 8, Node.js

## Architecture
    client (React) -> /api -> routes -> middleware (requireAuth) -> controllers -> models -> MongoDB
    server/src/utils/balance.js holds the money and settlement logic

## API
| Method | Path | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Sign in |
| GET | `/api/auth/me` | Current user |
| GET, POST | `/api/groups` | List user's groups, create group |
| POST | `/api/groups/join` | Join group via invite link or code |
| GET, DELETE | `/api/groups/:groupId` | Group details, balances, activity & delete |
| POST | `/api/groups/:groupId/expenses` | Add expense (equal or custom shares) |
| PUT, DELETE | `/api/groups/:groupId/expenses/:expenseId` | Edit, delete expense |
| POST | `/api/groups/:groupId/payments` | Send payment acknowledgement |
| POST | `/api/groups/:groupId/payments/:paymentId/confirm` | Verify receipt & mark paid |
| POST | `/api/groups/:groupId/payments/:paymentId/decline` | Decline payment acknowledgement |
| GET, POST | `/api/personal-expenses` | List, add personal expenses |
| DELETE | `/api/personal-expenses/:id` | Delete personal expense |

## Setup
Needs MongoDB running locally (or a MongoDB Atlas connection string).

    cd server
    npm install
    cp .env.example .env   # Note: on macOS, use PORT=5001 if AirPlay uses 5000
    npm run dev

In a second terminal:

    cd client
    npm install
    npm run dev

Open http://localhost:5173

## Tests
    cd server
    npm test
