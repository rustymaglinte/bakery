import React from "react";
import { Container, Row, Col } from "react-bootstrap";
import CardComponent from "./CardComponent";

import "./Cakes.css";

const Cakes = () => {
    return (
        <Container id="cakes">
            <Row className="card-container">
                <Col>
                    <Row><h1>Delicious Cakes</h1></Row>
                    <Row>
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/cake3.webp"
                                title="Chocolate Cake"
                                description="A delicious chocolate cake made with love."
                                price="$60"
                            />

                        </Col>
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/cake2.webp"
                                title="Lorem Ipsum"
                                description="Lorem ipsum dolor sit amet, consectetur adipiscing elit."
                                price="$60"
                            />
                        </Col>
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/cake4.webp"
                                title="Lorem Ipsum"
                                description="Lorem ipsum dolor sit amet, consectetur adipiscing elit."
                                price="$60"
                            />
                        </Col>
                   
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/cake1.webp"
                                title="Lorem Ipsum"
                                description="Lorem ipsum dolor sit amet, consectetur adipiscing elit."
                                price="$60"
                            />
                        </Col>
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/cake5.webp"
                                title="Lorem Ipsum"
                                description="Lorem ipsum dolor sit amet, consectetur adipiscing elit."
                                price="$60"
                            />
                        </Col>
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/cake6.webp"
                                title="Lorem Ipsum"
                                description="Lorem ipsum dolor sit amet, consectetur adipiscing elit."
                                price="$60"
                            />
                        </Col>
                    </Row>

                </Col>
              
            </Row>
        </Container>
    )
}

export default Cakes;