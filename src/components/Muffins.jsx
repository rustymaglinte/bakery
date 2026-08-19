import React from "react";
import { Container, Row, Col } from "react-bootstrap";
import CardComponent from "./CardComponent";

import "./Muffins.css";

const Muffins = () => {
    return (
        <Container id="cakes">
            <Row className="card-container">
                <Col>
                    <Row><h1>Fluffy Muffins and Cupcakes</h1></Row>
                    <Row>
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/muffin4.webp"
                                title="Banana Muffin"
                                description="Taste the aromatic banana flavor combined with fluffyness."
                                price="$15"
                            />

                        </Col>
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/muffin2.webp"
                                title="Lorem Ipsum"
                                description="Lorem ipsum dolor sit amet, consectetur adipiscing elit."
                                price="$15"
                            />
                        </Col>
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/muffin3.webp"
                                title="Lorem Ipsum"
                                description="Lorem ipsum dolor sit amet, consectetur adipiscing elit."
                                price="$15"
                            />
                        </Col>
                   
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/muffin1.webp"
                                title="Lorem Ipsum"
                                description="Lorem ipsum dolor sit amet, consectetur adipiscing elit."
                                price="$15"
                            />
                        </Col>
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/muffin5.webp"
                                title="Lorem Ipsum"
                                description="Lorem ipsum dolor sit amet, consectetur adipiscing elit."
                                price="$15"
                            />
                        </Col>
            
                    </Row>

                </Col>
              
            </Row>
        </Container>
    )
}

export default Muffins;