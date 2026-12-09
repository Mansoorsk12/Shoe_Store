# SNKS — Sneaker E-Commerce & Real-Time Inventory Management System

A full-stack, mobile-first sneaker storefront, customer order tracking portal, and protected administrator dashboard built with **React.js (JavaScript)**, **Node.js / Express**, **MongoDB (Mongoose)**, **Socket.IO**, **Web Push API**, **Google OAuth 2.0**, and **PDFKit**.

---

## Architecture Overview

```
React Storefront / Account / Admin (Vite + React Router + Axios + Socket.IO Client)
        │
        ├── REST API (/api/*) ──▶ Express Controllers ──▶ Mongoose Models ──▶ MongoDB
        │        ▲
        │        └── HTTP-only JWT Cookie + CSRF Origin Check + Role-Based Middleware
        │
        └── WebSockets (Socket.IO)
                 ├── Public Channel: live product stock updates (`stock:updated`)
                 ├── Private User Room (`user:<id>`): order tracking updates
                 └── Admin Room (`admins`): low-stock, out-of-stock & new order alerts
```

### Folder Structure

**Frontend (`/src`)**
- `src/services/api.js`: Central Axios client (`withCredentials: true`) separating network requests from UI components.
- `src/context/AuthContext.jsx`: User session state, Google OAuth popup + `postMessage` listener, sign-in/registration, and admin setup.
- `src/context/CartContext.jsx`: Shopping bag items, subtotal, drawer state, and live stock syncing.
- `src/context/SocketContext.jsx`: Socket.IO client subscribing to stock updates, private order tracking, and admin stock alerts.
- `src/hooks/usePushNotifications.js`: Registers `/sw.js` service worker and manages Web Push VAPID subscriptions.
- `src/routes/ProtectedRoute.jsx`: Guards customer and admin pages.
- `src/components/`: Reusable UI pieces (`Navbar`, `ProductCard`, `ProductImage`, `CartDrawer`, `OrderTrackerStepper`, `NotificationBell`, `AuthModal`, `Footer`, `admin/ProductFormModal`).
- `src/pages/`: `HomePage`, `ProductDetailPage`, `CheckoutPage`, `customer/CustomerAccountPage`, `admin/AdminDashboardPage`.

**Backend (`/backend` & `server.js`)**
- `backend/config/db.js` & `seed.js`: Connects Mongoose to `MONGODB_URI` (or an automatic embedded MongoDB instance in preview) and seeds initial sneaker drops.
- `backend/models/`: Mongoose schemas (`User`, `Product`, `Order`, `Notification`, `PushSubscription`).
- `backend/middleware/authMiddleware.js`: Verifies HTTP-only JWT cookies, enforces strict backend RBAC (`authorizeRoles('admin')`), and validates request origins.
- `backend/controllers/`: Modular MVC controllers for Auth, Products, Customers, Orders, Admin Dashboard/PDF, and Notifications.
- `backend/services/`: `pushService.js` (Web Push API), `pdfService.js` (PDFKit report streaming), `stockAlertService.js`.
- `backend/sockets/socketHandler.js`: Socket.IO room management and real-time event emitters.

---

## Setup & Installation

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Configure Environment Variables**
   Copy `.env.example` to `.env` and fill in your credentials:
   - `MONGODB_URI`: MongoDB Atlas or local connection string (optional in preview — falls back to embedded MongoDB automatically).
   - `JWT_SECRET`: Strong random secret for signing HTTP-only session cookies.
   - `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET`: From Google Cloud Console (`APIs & Services -> Credentials`).
   - `ADMIN_EMAILS`: Comma-separated email addresses automatically assigned the `admin` role on sign-in.
   - `ADMIN_PASSCODE`: Optional server-side passcode for administrator sign-in.
   - `VAPID_PUBLIC_KEY` & `VAPID_PRIVATE_KEY`: Optional Web Push keys (`npx web-push generate-vapid-keys`).

3. **Run Development Server**
   ```bash
   npm run dev
   ```

4. **Build & Run Production**
   ```bash
   npm run build
   npm start
   ```

---

## Security & Role-Based Access Control

- **Server-Side RBAC**: Customers always receive `role: 'customer'` during registration or OAuth sign-in. Self-selected admin roles are never accepted from client requests.
- **Strict Ownership**: Customers can edit only their own `name`, `phone`, and `address` (`PUT /api/customers/me`), and can view/receive Socket.IO updates only for their own orders.
- **Atomic Checkout**: Orders decrement product stock conditionally (`stock >= quantity`) in MongoDB to prevent overselling and block purchases when inventory hits zero.

* Author*
Mansoor Sadhik
