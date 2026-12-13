import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router";
import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";
import Card from "react-bootstrap/Card";
import Form from "react-bootstrap/Form";
import Spinner from "react-bootstrap/Spinner";
import { useAuth } from "./auth/authContext";

export default function LoginPage() {
  const { status, admin, notice, login } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (admin) return <Navigate to={location.state?.from ?? "/admin"} replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(err.message);
      setPassword("");
      setSubmitting(false);
    }
  }

  return (
    <main className="admin-login">
      <Card className="admin-login-card shadow-sm">
        <Card.Body>
          <h1 className="admin-login-title">My Bakery</h1>
          <p className="text-center text-muted mb-4">Sign in to manage the inventory</p>

          {notice && !error && <Alert variant="info">{notice}</Alert>}
          {error && (
            <Alert variant="danger" role="alert">
              {error}
            </Alert>
          )}

          <Form onSubmit={handleSubmit} noValidate>
            <Form.Group className="mb-3" controlId="login-email">
              <Form.Label>Email</Form.Label>
              <Form.Control
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
              />
            </Form.Group>
            <Form.Group className="mb-4" controlId="login-password">
              <Form.Label>Password</Form.Label>
              <Form.Control
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </Form.Group>
            <Button
              type="submit"
              variant="dark"
              className="w-100"
              disabled={submitting || status === "loading" || !email.trim() || !password}
            >
              {submitting && <Spinner size="sm" className="me-2" aria-hidden="true" />}
              Sign in
            </Button>
          </Form>
        </Card.Body>
      </Card>
      <Link to="/" className="mt-3 text-reset">
        ← Back to the website
      </Link>
    </main>
  );
}
