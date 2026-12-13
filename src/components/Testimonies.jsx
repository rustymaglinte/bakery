import Carousel from "react-bootstrap/Carousel";
import marcus from "../assets/images/man1.webp";
import trevor from "../assets/images/man3.webp";
import steph from "../assets/images/woman1.webp";
import trish from "../assets/images/woman5.webp";
import "./Testimonies.css";

// Sample testimonials. Replace with real customer reviews before launch.
const testimonies = [
  {
    name: "Marcus Reed",
    title: "Bread Lover",
    photo: marcus,
    quote:
      "The croissants are flaky, buttery and still warm when I get there. Saturday mornings aren't complete without them.",
  },
  {
    name: "Trevor Stone",
    title: "Muffin Lover",
    photo: trevor,
    quote:
      "The banana chocolate chip muffins are the best I've had. Always fresh, and the staff remember my order.",
  },
  {
    name: "Steph Baker",
    title: "Cake Lover",
    photo: steph,
    quote:
      "They made our anniversary cake and it was as beautiful as it was delicious. Every guest asked where it came from.",
  },
  {
    name: "Trish Smith",
    title: "Cookie Lover",
    photo: trish,
    quote:
      "The ginger molasses cookies are dangerously good. I buy a dozen at a time and they never make it home.",
  },
];

const Testimonies = () => (
  <section id="testimonies">
    <h2>What our customers are saying..</h2>
    <Carousel slide interval={4000}>
      {testimonies.map((t) => (
        <Carousel.Item key={t.name}>
          <blockquote className="test-container">
            <p className="test-quote">“{t.quote}”</p>
          </blockquote>
          <div className="customer">
            <img src={t.photo} alt={`Portrait of ${t.name}`} />
            <p className="customer-name">{t.name}</p>
            <p>{t.title}</p>
          </div>
        </Carousel.Item>
      ))}
    </Carousel>
  </section>
);

export default Testimonies;
