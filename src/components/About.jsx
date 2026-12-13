import { Container, Row, Col } from "react-bootstrap";
import "./About.css";

const About = () => (
  <Container id="about">
    <Row className="about">
      <Col lg={4} md={12}>
        <h2>About Us</h2>
        <p>
          My Bakery is a neighborhood bakery on Monroe Avenue in Rochester. Every
          morning we bake breads, pastries, cakes, pies and cookies from scratch in
          small batches, using real butter, fresh eggs and good flour. Stop by for a
          warm croissant, or talk to us about a custom cake for your next
          celebration.
        </p>
      </Col>
      <Col lg={4} md={6}>
        <h2>Our Mission</h2>
        <p>
          To bake honest, delicious food from simple ingredients, and to make every
          customer feel welcome, whether they come in for a single cookie or a
          wedding cake.
        </p>
      </Col>
      <Col lg={4} md={6}>
        <h2>Our Vision</h2>
        <p>
          To be the bakery our neighbors think of first: a warm, familiar place
          where traditional techniques meet new ideas, and where good bread is part
          of everyday life.
        </p>
      </Col>
    </Row>
  </Container>
);

export default About;
