# RentNDeliver — API Server

Node.js, Express, PostgreSQL (Sequelize), and Socket.IO server powering the **RentNDeliver** platform — supporting car rentals, road-carrier package deliveries, air-carrier package deliveries, real-time tracking/chat, Stripe payments & payouts, and the Admin Panel API.

---

## Tech Stack

- **Runtime & Framework:** Node.js, Express (`express`)
- **Database & ORM:** PostgreSQL (`pg`), Sequelize (`sequelize`, `sequelize-cli`)
- **Authentication:** JWT (`jsonwebtoken`), Password Hashing (`bcrypt`)
- **Real-Time:** Socket.IO (`socket.io`)
- **Payments & Payouts:** Stripe (`stripe`) with webhook support (`/user/stripe/webhook`)
- **Media Storage:** Cloudinary (`cloudinary`) + `multer` / `streamifier`
- **Push Notifications:** Firebase Admin SDK (`firebase-admin`)
- **Email & Utilities:** Nodemailer (`nodemailer`), Google Maps Distance Matrix (`axios`), PDF generation (`pdf-lib`), Moment Timezone (`moment-timezone`)

---

## Project Structure

```text
├── app.js                  # Express + HTTP + Socket.IO server entry point
├── config/
│   ├── config.json         # Sequelize database configuration (development/test/production)
│   └── services/           # Email, Firebase, Stripe, Socket.IO, Distance, Validation helpers
├── controller/
│   ├── admin/              # Admin panel controllers (auth, dashboard, users, cars, bookings, etc.)
│   └── user/               # Mobile/User API controllers (auth, cars, bookings, road/air delivery, etc.)
├── middleware/             # JWT auth and upload middlewares
├── migrations/             # Sequelize database migrations
├── models/                 # Sequelize models & associations
├── routes/
│   ├── users.js            # Main router mounting /user/* and /admin/* routes
│   ├── admin/              # Admin route modules
│   └── user/               # User route modules
└── seeders/                # Database seeders (e.g. default Admin account)
```

---

## Prerequisites

- **Node.js** (v18+ recommended)
- **npm**
- **PostgreSQL** (running locally or accessible remotely)

---

## Setup & Installation

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Create a `.env` file in the project root with the following variables:

```env
# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=rentndeliver
DB_USER=postgres
DB_PASSWORD=your_db_password

# Server & Auth
PORT=3001
JWT_SECRET=your_jwt_secret
FRONTEND_URL=http://localhost:3001

# SMTP / Email (Nodemailer)
SMTP_HOST=smtp.postmarkapp.com
SMTP_PORT=587
SMTP_USER=your_smtp_user
SMTP_PASS=your_smtp_password
EMAIL_FROM=support@rentndeliver.net
SMTP_SECURE=false

# Cloudinary
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# Stripe
STRIPE_PUBLIC_KEY=pk_test_...
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_CLIENT_ID=ca_...
STRIPE_API_VERSION=2025-03-31

# Google Maps
GOOGLE_MAPS_API_KEY=your_google_maps_api_key

# VinData (Vehicle Info)
VINDATA_SECRET_KEY=your_vindata_secret_key
VINDATA_USERNAME=your_vindata_username
VINDATA_PASSWORD=your_vindata_password
```

### 3. Configure Sequelize & Firebase

1. **Database Config:** Update `config/config.json` with your PostgreSQL credentials (`development.database` should match `DB_NAME`, e.g. `rentndeliver`).
2. **Firebase Admin SDK:** Place your Firebase service account JSON file in `config/` and ensure `config/services/firebaseService.js` points to its filename.

### 4. Create Database, Run Migrations & Seeders

Ensure the `rentndeliver` database exists in PostgreSQL, then run:

```bash
npx sequelize-cli db:migrate
npx sequelize-cli db:seed:all
```

> The default admin seeder (`seeders/20250227072113-seed-admins.js`) creates an admin user with email `admin@rentndeliver.com`.

### 5. Start the Server

```bash
npm start
```

This runs `nodemon app.js`. By default, the API and Socket.IO server listen on **`http://localhost:3001`** (configurable via `PORT` in `.env`).

---

## API Modules Overview

All routes are registered in `routes/users.js`:

### User & Mobile API (`/`, `/user/*`)
- **Auth & Profile:** `/` (`routes/user/userAuth.js`)
- **Cars & Bookings:** `/user/cars`, `/user/car-booking`
- **Road Carrier Delivery:** `/user/delivery-agent`, `/user/delivery-sender`
- **Air Carrier Delivery:** `/user/delivery-agent-by-air`, `/user/delivery-sender-by-air`
- **Payments, Bank Accounts & Withdrawals:** `/user/stripe`, `/user/transfers`, `/user/bank-account`, `/user/withdraw-transactions`
- **Reviews, Config & Push:** `/user/review-rating`, `/user/configuration`, `/user/push-notification`

### Admin Panel API (`/admin/*`)
- **Auth & Dashboard:** `/admin`, `/admin/dashboard`
- **User Management:** `/admin/user`, `/admin/deleted-accounts`, `/admin/help-and-support`
- **Cars & Bookings:** `/admin/car-type`, `/admin/cars`, `/admin/car-booking`
- **Road & Air Delivery:** `/admin/delivery-agent`, `/admin/delivery-sender`, `/admin/delivery-agent-by-air`, `/admin/delivery-sender-by-air`, `/admin/delivery-package-base-price`
- **Finance & Settings:** `/admin/commission-percentage`, `/admin/transactions`, `/admin/withdraw-transactions`, `/admin/configuration`
