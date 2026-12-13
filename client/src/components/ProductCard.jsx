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
              variant="dark"
              size="sm"
              onClick={() => setQuantity(product.id, 1, max)}
              aria-label={`Add ${product.name} to order`}
            >
              Add to order
            </Button>
          ) : (
            <QuantityStepper
              value={quantity}
              max={max}
              label={product.name}
              onChange={(q) => setQuantity(product.id, q, max)}
            />
          )}
          {quantity >= max && <div className="product-limit">Limit {max} per order</div>}
        </div>
      </Card.Footer>
    </Card>
  );
};

export default ProductCard;
