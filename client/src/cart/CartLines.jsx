import { useEffect, useRef, useState } from "react";
import Button from "react-bootstrap/Button";
import { formatPrice } from "../utils/formatPrice";
import QuantityStepper from "./QuantityStepper";

// Editable list of cart lines, used in the drawer and on the checkout page.
export default function CartLines({ lines, onChange, onRemove }) {
  const listRef = useRef(null);
  const focusList = useRef(false);
  const [announcement, setAnnouncement] = useState("");

  // A removed line takes its buttons with it; keep focus in the list.
  useEffect(() => {
    if (focusList.current) listRef.current?.focus();
    focusList.current = false;
  }, [lines.length]);

  const removed = (product) => {
    focusList.current = true;
    setAnnouncement(`${product.name} removed from your order`);
  };

  return (
    <>
      <div className="visually-hidden" aria-live="polite">
        {announcement}
      </div>
      <ul ref={listRef} tabIndex={-1} aria-label="Items in your order" className="cart-lines list-unstyled mb-0">
        {lines.map(({ product, quantity }) => (
          <li key={product.id} className="cart-line">
            <img src={product.imageUrl} alt="" className="cart-thumb" />
            <div className="flex-grow-1">
              <div className="fw-semibold">{product.name}</div>
              <div className="small text-muted">
                {formatPrice(product.priceCents)} each
                {product.requiresPrepayment && " · pay online"}
              </div>
              <div className="d-flex align-items-center gap-3 mt-1">
                <QuantityStepper
                  value={quantity}
                  max={product.maxPerOrder}
                  label={product.name}
                  onChange={(q) => {
                    if (q <= 0) removed(product);
                    onChange(product, q);
                  }}
                />
                <Button
                  variant="link"
                  size="sm"
                  className="p-0 text-danger"
                  onClick={() => {
                    removed(product);
                    onRemove(product);
                  }}
                  aria-label={`Remove ${product.name} from order`}
                >
                  Remove
                </Button>
              </div>
            </div>
            <div className="fw-semibold text-nowrap">{formatPrice(product.priceCents * quantity)}</div>
          </li>
        ))}
      </ul>
    </>
  );
}
