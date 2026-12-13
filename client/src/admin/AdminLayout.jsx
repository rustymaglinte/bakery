import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router";
import Button from "react-bootstrap/Button";
import Container from "react-bootstrap/Container";
import Navbar from "react-bootstrap/Navbar";
import { useAuth } from "./auth/authContext";

export default function AdminLayout() {
  const { admin, logout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  async function handleLogout() {
    setSigningOut(true);
    await logout().catch(() => {});
  }

  return (
    <div className="admin-shell">
      <Navbar bg="dark" variant="dark" className="admin-navbar">
        <Container fluid="lg">
          <div className="d-flex align-items-center gap-3">
            <Navbar.Brand as={Link} to="/admin">
              My Bakery <span className="admin-badge">Admin</span>
            </Navbar.Brand>
            <nav className="admin-tabs" aria-label="Admin sections">
              <NavLink to="/admin" end>
                Inventory
              </NavLink>
              <NavLink to="/admin/orders">Orders</NavLink>
            </nav>
          </div>
          <div className="d-flex align-items-center gap-3">
            <span className="text-light small d-none d-sm-inline">{admin.email}</span>
            <Link to="/" className="btn btn-outline-light btn-sm">
              View site
            </Link>
            <Button variant="light" size="sm" onClick={handleLogout} disabled={signingOut}>
              Sign out
            </Button>
          </div>
        </Container>
      </Navbar>
      <Container fluid="lg" as="main" className="py-4">
        <Outlet />
      </Container>
    </div>
  );
}
