import { BrowserRouter, Link, Route, Routes } from 'react-router';
import { LandingPage } from './pages/LandingPage';
import { SlicePlaceholderPage } from './pages/SlicePlaceholderPage';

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
        <Route
          path="/:slug"
          element={<SlicePlaceholderPage title="Public Storefront" sliceLabel="Slice 1" />}
        />
        <Route
          path="/:slug/order-sent"
          element={<SlicePlaceholderPage title="Order Confirmation" sliceLabel="Slice 3" />}
        />
        <Route
          path="/:slug/admin/login"
          element={<SlicePlaceholderPage title="Vendor Admin Login" sliceLabel="Slice 4" />}
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
