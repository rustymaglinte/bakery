import React, { useState, useEffect } from "react";
import "./NavBar.css";
import Container from 'react-bootstrap/Container';
import Nav from 'react-bootstrap/Nav';
import Navbar from 'react-bootstrap/Navbar';
import { NavbarBrand } from "react-bootstrap";


const NavBar = () => {
    const [scrolled, setScrolled] = useState(false);

    useEffect(() => {
        const handleScroll = () => {
            setScrolled(window.scrollY > 0);
        };

        window.addEventListener('scroll', handleScroll);
        return () => {
            window.removeEventListener('scroll', handleScroll);
        };
    }, []);
    return (
        <Navbar collapseOnSelect expand="md" variant={scrolled ? "light" : "dark"} fixed="top" className={`navigation ${scrolled ? 'navigation-scrolled' : ''}`}>
            <Container fluid className="nav-container">
                <NavbarBrand href="#carousel"><h2>My Bakery</h2></NavbarBrand>
                <Navbar.Toggle aria-controls="responsive-navbar-nav" />
                <Navbar.Collapse id="responsive-navbar-nav">

                    <Nav className="me-auto" />
                    <Nav>
                        {/* <Nav.Link className={`nav-content ${scrolled ? 'nav-content-scrolled' : ''}`} href="#cakes">Cakes</Nav.Link>
                        <Nav.Link className={`nav-content ${scrolled ? 'nav-content-scrolled' : ''}`} href="#breads">Breads and Croissants</Nav.Link>
                        <Nav.Link className={`nav-content ${scrolled ? 'nav-content-scrolled' : ''}`} href="#cookies">Cookies</Nav.Link>
                        <Nav.Link className={`nav-content ${scrolled ? 'nav-content-scrolled' : ''}`} href="#pies">Pies</Nav.Link>
                        <Nav.Link className={`nav-content ${scrolled ? 'nav-content-scrolled' : ''}`} href="#muffins">Muffins and Cupcakes</Nav.Link> */}

                        <Nav.Link className={`nav-content ${scrolled ? 'nav-content-scrolled' : ''}`} href="#about">About Us</Nav.Link>
                        <Nav.Link className={`nav-content ${scrolled ? 'nav-content-scrolled' : ''}`} href="#testimonies">Testimonies</Nav.Link>
                        <Nav.Link className={`nav-content ${scrolled ? 'nav-content-scrolled' : ''}`} href="#products">Products</Nav.Link>
                        <Nav.Link className={`nav-content ${scrolled ? 'nav-content-scrolled' : ''}`} href="#location">Location</Nav.Link>

                    </Nav>
                    <Nav className="me-auto" />
                    <Nav.Link className={`nav-button ${scrolled ? 'nav-button-scrolled' : ''}`} size="lg" href="#contact">Contact Us</Nav.Link>
                </Navbar.Collapse>

            </Container>
        </Navbar>
    );
}

export default NavBar;