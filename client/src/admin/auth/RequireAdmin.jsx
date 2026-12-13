import { Navigate, useLocation } from "react-router";
import Spinner from "react-bootstrap/Spinner";
import { useAuth } from "./authContext";

export default function RequireAdmin({ children }) {
  const { status, admin } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return (
      <div className="d-flex justify-content-center py-5" role="status">
        <Spinner animation="border" />
        <span className="visually-hidden">Checking your session…</span>
      </div>
    );
  }
  if (!admin) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }
  return children;
}
