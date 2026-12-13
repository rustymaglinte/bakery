import { Link } from "react-router";
import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";
import Offcanvas from "react-bootstrap/Offcanvas";
import { formatPrice } from "../utils/formatPrice";
import CartLines from "./CartLines";
import useCartLines from "./useCartLines";
import { useOrderingOptions } from "../hooks/queries";
import "./cart.css";

export default function CartDrawer({ show, onHide }) {
  const { cart, lines, subtotalCents, loading, error, reload } = useCartLines();
  const cutoffLabel = useOrderingOptions().data?.cutoffLabel;

  return (
    <Offcanvas show={show} onHide={onHide} placement="end" aria-labelledby="cart-title">
      <Offcanvas.Header closeButton>
        <Offcanvas.Title id="cart-title">Your order</Offcanvas.Title>
      </Offcanvas.Header>
      <Offcanvas.Body className="d-flex flex-column">
        {cart.adjusted && (
          <Alert variant="warning" onClose={cart.dismissAdjusted} dismissible>
            Your order was updated: some items are no longer available or have a lower limit.
          </Alert>
        )}
        {error && cart.count > 0 ? (
          <Alert variant="danger">
            Couldn&apos;t load your order.{" "}
            <Button variant="link" className="p-0 align-baseline" onClick={reload}>
              Try again
            </Button>
          </Alert>
        ) : loading && cart.count > 0 ? null : lines.length === 0 ? (
          <p className="text-muted">Your order is empty. Add something tasty from the menu!</p>
        ) : (
          <>
            <CartLines
              lines={lines}
              onChange={(product, q) => cart.setQuantity(product.id, q, product.maxPerOrder)}
              onRemove={(product) => cart.remove(product.id)}
            />
            <div className="mt-auto pt-3 border-top">
              <div className="d-flex justify-content-between fw-bold mb-1">
                <span>Subtotal</span>
                <span>{formatPrice(subtotalCents)}</span>
              </div>
              <p className="small text-muted">
                Pickup only{cutoffLabel && ` · order by ${cutoffLabel} for next-day pickup`}
              </p>
              <Link to="/order" className="btn btn-dark w-100" onClick={onHide}>
                Choose pickup time
              </Link>
              <Button variant="link" className="w-100 mt-1 text-reset" onClick={onHide}>
                Keep browsing
              </Button>
            </div>
          </>
        )}
      </Offcanvas.Body>
    </Offcanvas>
  );
}
