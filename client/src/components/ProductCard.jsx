import { useEffect, useRef } from "react";
import Button from "react-bootstrap/Button";
import Card from "react-bootstrap/Card";
import { useCart } from "../cart/cartContext";
import QuantityStepper from "../cart/QuantityStepper";
import { formatPrice } from "../utils/formatPrice";
import "./ProductCard.css";

const ProductCard = ({ product }) => {
  const { quantityOf, setQuantity } = useCart();
  const quantity = quantityOf(product.id);
  const max = product.maxPerOrder;

  // "Add to order" and the − n + stepper replace each other; move focus to the
  // control that appears so keyboard users don't lose their place.
  const addRef = useRef(null);
  const decrementRef = useRef(null);
  const incrementRef = useRef(null);
  const focusNext = useRef(null);
  useEffect(() => {
    const target = { add: addRef, decrement: decrementRef, increment: incrementRef }[focusNext.current];
    target?.current?.focus();
    focusNext.current = null;
  }, [quantity]);

  const change = (q) => {
    if (q <= 0) focusNext.current = "add";
    else if (q >= max) focusNext.current = "decrement"; // + becomes disabled
    else if (quantity === 0) focusNext.current = "increment";
    setQuantity(product.id, q, max);
  };

  return (
    <Card className="product-card h-100">
      <Card.Img variant="top" src={product.imageUrl} alt={product.name} loading="lazy" />
      <Card.Body>
        <Card.Title as="h4">{product.name}</Card.Title>
        <Card.Text>{product.description}</Card.Text>
      </Card.Body>
      <Card.Footer className="product-price">
        <div>{formatPrice(product.priceCents)}</div>
        <div className="product-order mt-2">
          {quantity === 0 ? (
            <Button
              ref={addRef}
              variant="dark"
              size="sm"
              onClick={() => change(1)}
              aria-label={`Add ${product.name} to order`}
            >
              Add to order
            </Button>
          ) : (
            <QuantityStepper
              value={quantity}
              max={max}
              label={product.name}
              onChange={change}
              decrementRef={decrementRef}
              incrementRef={incrementRef}
            />
          )}
          {quantity >= max && <div className="product-limit">Limit {max} per order</div>}
        </div>
      </Card.Footer>
    </Card>
  );
};

export default ProductCard;
