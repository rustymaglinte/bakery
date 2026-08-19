import React from "react";
import Carousel from 'react-bootstrap/Carousel';
import "./Home.css";

const Home = () => {
    return (
        <Carousel fade interval={3000} id="carousel">
            <Carousel.Item>
                <div className="image-container">
                    <div className="image-gradient"></div>
                    <img className="home-img" src="/bakery1/media/bread6.webp" alt="" text="First slide" />
                </div>
                <Carousel.Caption>
                    <h1>Yummy croissants..</h1>
                </Carousel.Caption>
            </Carousel.Item>
            <Carousel.Item>
                <div className="image-container">
                    <div className="image-gradient"></div>
                    <img className="home-img" src="/bakery1/media/cake4.webp" alt="" text="Second slide" />
                </div>
                <Carousel.Caption>
                    <h1>Delicious cakes..</h1>
                </Carousel.Caption>
            </Carousel.Item>
            <Carousel.Item>
                <div className="image-container">
                    <div className="image-gradient"></div>
                    <img className="home-img" src="/bakery1/media/cookie3.webp" alt="" text="Third slide" />
                </div>
                <Carousel.Caption>
                    <h1>Crunchy cookies..</h1>
                </Carousel.Caption>
            </Carousel.Item>

            <Carousel.Item>
                <div className="image-container">
                    <div className="image-gradient"></div>
                    <img className="home-img" src="/bakery1/media/muffin3.webp" alt="" text="Third slide" />
                </div>
                <Carousel.Caption>
                    <h1>Fluffy muffins..</h1>
                </Carousel.Caption>
            </Carousel.Item>

            <Carousel.Item>
                <div className="image-container">
                    <div className="image-gradient"></div>
                    <img className="home-img" src="/bakery1/media/pie5.webp" alt="" text="Third slide" />
                </div>
                <Carousel.Caption>
                    <h1>Tasty pies..</h1>
                </Carousel.Caption>
            </Carousel.Item>

        </Carousel>
    )
}

export default Home;