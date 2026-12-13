import { useState, useEffect } from "react";
import Container from "react-bootstrap/Container";
import Nav from "react-bootstrap/Nav";
import Navbar from "react-bootstrap/Navbar";
import "./NavBar.css";

const links = [
  { href: "#about", label: "About Us" },
  { href: "#testimonies", label: "Testimonies" },
  { href: "#products", label: "Products" },
  { href: "#location", label: "Location" },
];

const NavBar = () => {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 0);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <Navbar
      collapseOnSelect
      expand="md"
      variant={scrolled ? "light" : "dark"}
      fixed="top"
      className={`navigation ${scrolled ? "navigation-scrolled" : ""}`}
    >
      <Container fluid className="nav-container">
        <Navbar.Brand href="#carousel">
          <span className="brand-name">My Bakery</span>
        </Navbar.Brand>
        <Navbar.Toggle aria-controls="main-navbar-nav" />
        <Navbar.Collapse id="main-navbar-nav">
          <Nav className="mx-auto">
            {links.map((link) => (
              <Nav.Link
                key={link.href}
                href={link.href}
                className={`nav-content ${scrolled ? "nav-content-scrolled" : ""}`}
              >
                {link.label}
              </Nav.Link>
            ))}
          </Nav>
          <Nav.Link
            href="#contact"
            className={`nav-button ${scrolled ? "nav-button-scrolled" : ""}`}
          >
            Contact Us
          </Nav.Link>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
};

export default NavBar;
