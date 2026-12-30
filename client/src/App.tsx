import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router';
import { AdminLayout } from './pages/admin/AdminLayout';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminSectionPlaceholder } from './pages/admin/AdminSectionPlaceholder';
import { LandingPage } from './pages/LandingPage';
import { OrderSentPage } from './pages/OrderSentPage';
import { StorefrontPage } from './pages/StorefrontPage';

function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-12 text-center">
      <h1 className="font-display text-2xl font-bold tracking-tight text-stone-950">
        Page not found
      </h1>
      <p className="mt-2 text-sm text-stone-600">
        Check the storefront link or return to ShopEasy home.
      </p>
      <div className="mt-6">
        <Link
          to="/"
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-stone-900 px-5 text-sm font-semibold text-white hover:bg-stone-800"
        >
          Go Home
        </Link>
      </div>
    </main>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/:slug" element={<StorefrontPage />} />
        <Route path="/:slug/order-sent" element={<OrderSentPage />} />
        <Route path="/:slug/admin/login" element={<AdminLoginPage />} />
        <Route path="/:slug/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="orders" replace />} />
          <Route
            path="orders"
            element={
              <AdminSectionPlaceholder
                title="Order Log"
                sliceLabel="Slice 6"
                description="Today’s revenue strip, order status filters, 1-tap paid/delivered updates, and pre-filled WhatsApp buyer follow-up arrive in Slice 6."
              />
            }
          />
          <Route
            path="products"
            element={
              <AdminSectionPlaceholder
                title="Price Sheet & Stock"
                sliceLabel="Slice 5"
                description="1-tap stock toggles, inline Naira price editing, product CRUD, and compressed 800px photo uploads arrive in Slice 5."
              />
            }
          />
          <Route
            path="settings"
            element={
              <AdminSectionPlaceholder
                title="Store Settings"
                sliceLabel="Slice 7"
                description="Store branding, WhatsApp number, delivery zone editor, bank details, and order note prompts arrive in Slice 7."
              />
            }
          />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
