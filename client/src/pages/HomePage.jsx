import NavBar from "../components/NavBar";
import Home from "../components/Home";
import About from "../components/About";
import Testimonies from "../components/Testimonies";
import Products from "../components/Products";
import Location from "../components/Location";
import Footer from "../components/Footer";

const HomePage = () => (
  <>
    <NavBar />
    <main>
      <Home />
      <About />
      <Testimonies />
      <Products />
      <Location />
    </main>
    <Footer />
  </>
);

export default HomePage;
