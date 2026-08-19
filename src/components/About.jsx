import React from "react";
import { Container, Row, Col } from "react-bootstrap";
import "./About.css";

const About = () => {
    return (
        <React.Fragment>
            <Container id="about">
                <Row className="about">
                    <Col lg={4} md={12}>
                        <h2>About Us</h2>
                        <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit.
                            In porttitor pulvinar felis vulputate tristique. Nulla facilisi.
                            Sed aliquam eros sit amet mi egestas mattis et in mauris.
                            Donec non diam sapien. Donec malesuada orci nec malesuada tempus.
                            Quisque odio lacus, feugiat et placerat ultricies, elementum at orci.
                            Nam ut vestibulum tortor. </p>
                    </Col>
                    <Col lg={4} md={6}>
                        <h2>Our Mission</h2>
                        <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit.
                            In porttitor pulvinar felis vulputate tristique. Nulla facilisi.
                            Sed aliquam eros sit amet mi egestas mattis et in mauris.
                            Donec non diam sapien.</p>
                    </Col>
                    <Col lg={4} md={6}>
                        <h2>Our Vision</h2>
                        <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit.
                            In porttitor pulvinar felis vulputate tristique. Nulla facilisi.
                            Sed aliquam eros sit amet mi egestas mattis et in mauris.
                            Donec non diam sapien.</p>
                    </Col>

                </Row>
            </Container>
        </React.Fragment>
    )

}

export default About;