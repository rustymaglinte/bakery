import Carousel from "react-bootstrap/Carousel";
import croissants from "../assets/images/bread6.webp";
import cake from "../assets/images/cake4.webp";
import cookies from "../assets/images/cookie3.webp";
import muffins from "../assets/images/muffin3.webp";
import quiche from "../assets/images/pie5.webp";
import "./Home.css";

const slides = [
  { image: croissants, alt: "A basket of freshly baked croissants", caption: "Yummy croissants.." },
  { image: cake, alt: "A glazed chocolate cake with one slice cut", caption: "Delicious cakes.." },
  { image: cookies, alt: "Chocolate chip cookies cooling on a rack", caption: "Crunchy cookies.." },
  { image: muffins, alt: "A batch of double chocolate muffins", caption: "Fluffy muffins.." },
  { image: quiche, alt: "Three savory quiches on a table", caption: "Tasty pies.." },
];

const Home = () => (
  <Carousel fade interval={3000} id="carousel">
    {slides.map((slide) => (
      <Carousel.Item key={slide.caption}>
        <div className="image-container">
          <div className="image-gradient"></div>
          <img className="home-img" src={slide.image} alt={slide.alt} />
        </div>
        <Carousel.Caption>
          <p className="hero-caption">{slide.caption}</p>
        </Carousel.Caption>
      </Carousel.Item>
    ))}
  </Carousel>
);

export default Home;
