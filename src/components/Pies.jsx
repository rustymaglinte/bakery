import React from "react";
import { Container, Row, Col } from "react-bootstrap";
import CardComponent from "./CardComponent";

import "./Pies.css";

const Pies = () => {
    return (
        <Container id="cakes">
            <Row className="card-container">
                <Col>
                    <Row><h1>Tasty Pies</h1></Row>
                    <Row>
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/pie1.webp"
                                title="Apple Pie"
                                description="The freshness of apple baked with love."
                                price="$40"
                            />

                        </Col>
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/pie2.webp"
                                title="Lorem Ipsum"
                                description="Lorem ipsum dolor sit amet, consectetur adipiscing elit."
                                price="$40"
                            />
                        </Col>
                       
                   
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/pie4.webp"
                                title="Lorem Ipsum"
                                description="Lorem ipsum dolor sit amet, consectetur adipiscing elit."
                                price="$40"
                            />
                        </Col>
                        <Col lg={2} md={3} sm={6}>
                            <CardComponent
                                src="/bakery1/media/pie5.webp"
                                title="Lorem Ipsum"
                                description="Lorem ipsum dolor sit amet, consectetur adipiscing elit."
                                price="$40"
                            />
                        </Col>
                        
                    </Row>

                </Col>
              
            </Row>
        </Container>
    )
}

export default Pies;