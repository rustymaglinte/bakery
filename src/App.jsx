import React from "react";
import NavBar from "./components/NavBar";
import Home from "./components/Home";
import About from "./components/About";
import Testimonies from "./components/Testimonies";
import Products from "./components/Products";
import Location from "./components/Location";
import Footer from "./components/Footer";

const App = () => {
  return (
    <div>
      <NavBar />
      <Home />
      <About />
      <Testimonies />
      <Products />  
      <Location />
      <Footer />
    </div>
  )
}

export default App;