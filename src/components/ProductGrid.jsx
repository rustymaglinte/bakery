import { Container, Row, Col } from "react-bootstrap";
import ProductCard from "./ProductCard";
import "./ProductGrid.css";

const ProductGrid = ({ title, products }) => (
  <Container fluid className="product-grid">
    <h3 className="product-grid-title">{title}</h3>
    <Row className="g-4 justify-content-center">
      {products.map((product) => (
        <Col key={product.id} xs={12} sm={6} md={4} lg={2}>
          <ProductCard product={product} />
        </Col>
      ))}
    </Row>
  </Container>
);

export default ProductGrid;
