import React from "react";
import { Container, Row, Col } from "react-bootstrap";
import CardComponent from "./CardComponent";

import "./Cookies.css";

const Cookies = () => {
    return (
        <Container id="cakes">
            <Row className="card-container">
                <Col>
                    <Row><h1>Crunchy Cookies</h1></Row>
                    <Row>
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/cookie3.webp"
                                title="Raisin Cookies"
                                description="A crunch you will never forget."
                                price="$5"
                            />

                        </Col>
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/cookie2.webp"
                                title="Mousse-Chocolate Cake"
                                description="A delicious chocolate cake made with love."
                                price="$5"
                            />
                        </Col>
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/cookie1.webp"
                                title="Mousse-Chocolate Cake"
                                description="A delicious chocolate cake made with love."
                                price="$5"
                            />
                        </Col>
                   
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/cookie4.webp"
                                title="Mousse-Chocolate Cake"
                                description="A delicious chocolate cake made with love."
                                price="$5"
                            />
                        </Col>
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/cookie5.webp"
                                title="Mousse-Chocolate Cake"
                                description="A delicious chocolate cake made with love."
                                price="$5"
                            />
                        </Col>
                    </Row>

                </Col>
              
            </Row>
        </Container>
    )
}

export default Cookies;