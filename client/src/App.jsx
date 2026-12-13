import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router";
import Spinner from "react-bootstrap/Spinner";
import HomePage from "./pages/HomePage";
import NotFoundPage from "./pages/NotFoundPage";

// The admin area is a separate bundle, so public visitors never download it.
const AdminApp = lazy(() => import("./admin/AdminApp"));
const CheckoutPage = lazy(() => import("./ordering/CheckoutPage"));
const OrderPage = lazy(() => import("./ordering/OrderPage"));

const PageLoading = () => (
  <div className="d-flex justify-content-center align-items-center vh-100" role="status">
    <Spinner animation="border" />
    <span className="visually-hidden">Loading…</span>
  </div>
);

const App = () => (
  <Routes>
    <Route path="/" element={<HomePage />} />
    <Route
      path="/order"
      element={
        <Suspense fallback={<PageLoading />}>
          <CheckoutPage />
        </Suspense>
      }
    />
    <Route
      path="/orders/:token"
      element={
        <Suspense fallback={<PageLoading />}>
          <OrderPage />
        </Suspense>
      }
    />
    <Route
      path="/admin/*"
      element={
        <Suspense fallback={<PageLoading />}>
          <AdminApp />
        </Suspense>
      }
    />
    <Route path="*" element={<NotFoundPage />} />
  </Routes>
);

export default App;
