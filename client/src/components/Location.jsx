import locationMap from "../assets/images/location.webp";
import "./Location.css";

const Location = () => (
  <section id="location">
    <h2>Where to find us..</h2>
    <div className="img-location">
      <img src={locationMap} alt="Map showing My Bakery at 2740 Monroe Ave, Rochester, NY" />
    </div>
  </section>
);

export default Location;
