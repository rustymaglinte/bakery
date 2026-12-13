import { Container, Row, Col } from "react-bootstrap";
import { FaGem, FaHome, FaEnvelope, FaPhone, FaPrint } from "react-icons/fa";
import useCategories from "../hooks/useCategories";
import { BAKERY, BAKERY_ADDRESS } from "../bakery";
import "./Footer.css";

const links = [
  { href: "#carousel", label: "Home" },
  { href: "#about", label: "About Us" },
  { href: "#testimonies", label: "Testimonies" },
  { href: "#products", label: "Products" },
  { href: "#location", label: "Location" },
];

const Footer = () => {
  const { categories } = useCategories();
  return (
    <footer className="site-footer text-center text-md-start mt-4">
      <Container className="contacts">
        <Row className="pt-4">
          <Col md={3} lg={4} xl={3} className="mx-auto mb-4">
            <h6 className="text-uppercase fw-bold mb-4">
              <FaGem className="footer-icon me-3" aria-hidden="true" />
              My Bakery
            </h6>
            <p>
              Fresh breads, pastries and desserts, made from scratch every day in
              Rochester, NY.
            </p>
          </Col>

          <Col md={2} lg={2} xl={2} className="mx-auto mb-4">
            <h6 className="text-uppercase fw-bold mb-4">Products</h6>
            {categories.map((c) => (
              <p key={c.key}>{c.label}</p>
            ))}
          </Col>

          <Col md={3} lg={2} xl={2} className="mx-auto mb-4">
            <h6 className="text-uppercase fw-bold mb-4">Useful links</h6>
            {links.map((link) => (
              <p key={link.href}>
                <a href={link.href} className="text-reset">
                  {link.label}
                </a>
              </p>
            ))}
          </Col>

          <Col md={4} lg={3} xl={3} className="mx-auto mb-md-0 mb-4">
            <h6 className="text-uppercase fw-bold mb-4" id="contact">
              Contact
            </h6>
            <p>
              <FaHome className="footer-icon me-2" aria-hidden="true" />
              {BAKERY_ADDRESS}, {BAKERY.country}
            </p>
            <p>
              <FaEnvelope className="footer-icon me-3" aria-hidden="true" />
              <a href={`mailto:${BAKERY.email}`} className="text-reset">
                {BAKERY.email}
              </a>
            </p>
            <p>
              <FaPhone className="footer-icon me-3" aria-hidden="true" />
              <a href={BAKERY.phone.href} className="text-reset">
                {BAKERY.phone.display}
              </a>
            </p>
            <p>
              <FaPrint className="footer-icon me-3" aria-hidden="true" />
              Fax: {BAKERY.fax}
            </p>
          </Col>
        </Row>
      </Container>

      <div className="text-center p-4 copyright">
        © {new Date().getFullYear()} <span className="fw-bold">My Bakery</span>
      </div>
    </footer>
  );
};

export default Footer;
