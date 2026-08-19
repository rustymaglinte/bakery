import React, { useState, useEffect } from "react";
import Container from 'react-bootstrap/Container';
import Nav from 'react-bootstrap/Nav';
import Navbar from 'react-bootstrap/Navbar';

import "./Products.css"

import Cakes from "./Cakes";
import Breads from "./Breads";
import Button from 'react-bootstrap/Button';
import Cookies from "./Cookies";
import Pies from "./Pies";
import Muffins from "./Muffins";

const Products = () => {

    const [activeSection, setActiveSection] = useState('Cakes');
    const [transitioning, setTransitioning] = useState(false);

    useEffect(() => {
        setTransitioning(true);
        const transitionTimeout = setTimeout(() => {
            setTransitioning(false);
        }, 800); // Should match the transition duration in CSS (0.5s)
        return () => clearTimeout(transitionTimeout);
    }, [activeSection]);


    const renderSection = () => {
        switch (activeSection) {
            case 'Cakes':
                return <Cakes />;
            case 'Breads':
                return <Breads />;
            case 'Cookies':
                return <Cookies />;
            case 'Pies':
                return <Pies />;
            case 'Muffins':
                return <Muffins />;
            default:
                return null;
        }
    };

    return (
        <div id="products">
            <h2 className="product-title">What we offer..</h2>
            <Navbar collapse>
                <Container fluid className="product-container">
                    <Navbar.Toggle aria-controls="responsive-navbar-nav" />
                    <Navbar.Collapse id="responsive-navbar-nav">
                        <Nav.Link />
                        <Nav className="me-auto" />
                        <Nav>
                            <Nav.Link onClick={() => setActiveSection('Cakes')}
                                className={activeSection === "Cakes" ? "active-link" : ""}>Cakes</Nav.Link>
                            <Nav.Link onClick={() => setActiveSection('Breads')}
                                className={activeSection === "Breads" ? "active-link" : ""}>Breads and Croissants</Nav.Link>
                            <Nav.Link onClick={() => setActiveSection('Cookies')}
                                className={activeSection === "Cookies" ? "active-link" : ""}>Cookies</Nav.Link>
                            <Nav.Link onClick={() => setActiveSection('Pies')}
                                className={activeSection === "Pies" ? "active-link" : ""}>Pies</Nav.Link>
                            <Nav.Link onClick={() => setActiveSection('Muffins')}
                                className={activeSection === "Muffins" ? "active-link" : ""}>Muffins and Cupcakes</Nav.Link>

                        </Nav>
                        <Nav className="me-auto" />
                        <Nav.Link />
                    </Navbar.Collapse>
                </Container>
            </Navbar>
            <div className={`rendered-products ${transitioning ? "transitioning" : ""}`}>
                {renderSection()}
                <Button className="back-button" href="#products">Back to products ↗</Button>
            </div>
        </div>
    )
}

export default Products;