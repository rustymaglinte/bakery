import Button from "react-bootstrap/Button";
import { formatPrice } from "../utils/formatPrice";
import QuantityStepper from "./QuantityStepper";

// Editable list of cart lines, used in the drawer and on the checkout page.
export default function CartLines({ lines, onChange, onRemove }) {
  return (
    <ul className="cart-lines list-unstyled mb-0">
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
                onChange={(q) => onChange(product, q)}
              />
              <Button
                variant="link"
                size="sm"
                className="p-0 text-danger"
                onClick={() => onRemove(product)}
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
  );
}
