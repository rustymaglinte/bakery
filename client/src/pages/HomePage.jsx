import NavBar from "../components/NavBar";
import Home from "../components/Home";
import About from "../components/About";
import Testimonies from "../components/Testimonies";
import Products from "../components/Products";
import Location from "../components/Location";
import Footer from "../components/Footer";
import CartButton from "../cart/CartButton";
import useScrollToHash from "./useScrollToHash";

const HomePage = () => {
  useScrollToHash();
  return (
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
      <CartButton />
    </>
  );
};

export default HomePage;
