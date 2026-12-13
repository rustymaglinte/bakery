import "./Location.css";

const ADDRESS = "2740 Monroe Ave, Rochester, NY 14618";
const MAP_SRC = `https://maps.google.com/maps?q=${encodeURIComponent(ADDRESS)}&z=15&output=embed`;

const Location = () => (
  <section id="location">
    <h2>Where to find us..</h2>
    <p className="location-address">{ADDRESS}</p>
    <div className="map-frame">
      <iframe
        title={`Google Map showing My Bakery at ${ADDRESS}`}
        src={MAP_SRC}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
      />
    </div>
  </section>
);

export default Location;
