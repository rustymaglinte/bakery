import Card from "react-bootstrap/Card";
import { formatPrice } from "../utils/formatPrice";
import "./ProductCard.css";

const ProductCard = ({ product }) => (
  <Card className="product-card h-100">
    <Card.Img variant="top" src={product.imageUrl} alt={product.name} loading="lazy" />
    <Card.Body>
      <Card.Title as="h4">{product.name}</Card.Title>
      <Card.Text>{product.description}</Card.Text>
    </Card.Body>
    <Card.Footer className="product-price">{formatPrice(product.priceCents)}</Card.Footer>
  </Card>
);

export default ProductCard;
