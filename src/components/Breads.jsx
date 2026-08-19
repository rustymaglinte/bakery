import React from "react";
import { Container, Row, Col } from "react-bootstrap";
import CardComponent from "./CardComponent";

import "./Breads.css";

const Breads = () => {
    return (
        <Container id="cakes">
            <Row className="card-container">
                <Col>
                    <Row><h1>Yummy Bread and Croissants</h1></Row>
                    <Row>
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/bread4.webp"
                                title="Butter Croissant"
                                description="A buttery goodness you'll love."
                                price="$10"
                            />

                        </Col>
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/bread6.webp"
                                title="Lorem Ipsum"
                                description="Lorem ipsum dolor sit amet, consectetur adipiscing elit."
                                price="$10"
                            />
                        </Col>
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/bread1.webp"
                                title="Lorem Ipsum"
                                description="Lorem ipsum dolor sit amet, consectetur adipiscing elit."
                                price="$10"
                            />
                        </Col>
                   
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/bread9.webp"
                                title="Lorem Ipsum"
                                description="Lorem ipsum dolor sit amet, consectetur adipiscing elit."
                                price="$10"
                            />
                        </Col>
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/bread10.webp"
                                title="Lorem Ipsum"
                                description="Lorem ipsum dolor sit amet, consectetur adipiscing elit."
                                price="$10"
                            />
                        </Col>
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/bread2.webp"
                                title="Lorem Ipsum"
                                description="Lorem ipsum dolor sit amet, consectetur adipiscing elit."
                                price="$10"
                            />
                        </Col>
                    </Row>

                </Col>
              
            </Row>
        </Container>
    )
}

export default Breads;