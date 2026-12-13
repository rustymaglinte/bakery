import { Link } from "react-router";
import { BAKERY, BAKERY_ADDRESS } from "../bakery";
import "./ordering.css";

// Simple header/footer frame for the checkout and order pages.
export default function PageShell({ children }) {
  return (
    <div className="order-shell">
      <header className="order-header">
        <Link to="/" className="order-brand">
          My Bakery
        </Link>
        <Link to="/#products" className="small text-reset">
          ← Back to the menu
        </Link>
      </header>
      <main className="order-main">{children}</main>
      <footer className="order-footer">
        {BAKERY.name} · {BAKERY_ADDRESS}
      </footer>
    </div>
  );
}
