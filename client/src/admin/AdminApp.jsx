import { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router";
import AuthProvider from "./auth/AuthProvider";
import RequireAdmin from "./auth/RequireAdmin";
import AdminLayout from "./AdminLayout";
import LoginPage from "./LoginPage";
import DashboardPage from "./DashboardPage";
import OrdersPage from "./OrdersPage";
import "./admin.css";

export default function AdminApp() {
  useEffect(() => {
    const previous = document.title;
    document.title = "Admin · My Bakery";
    return () => {
      document.title = previous;
    };
  }, []);

  return (
    <AuthProvider>
      <Routes>
        <Route path="login" element={<LoginPage />} />
        <Route
          element={
            <RequireAdmin>
              <AdminLayout />
            </RequireAdmin>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="orders" element={<OrdersPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </AuthProvider>
  );
}
