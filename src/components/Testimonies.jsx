import React from "react";
import Carousel from 'react-bootstrap/Carousel';
import "./Testimonies.css";

const Testimonies = () => {
    return (
        <div id="testimonies">
            <h2>What our customers are saying..</h2>
            <Carousel slide interval={4000} >
                <Carousel.Item>                   
                        <div className="test-container">
                            <h3>"Lorem ipsum dolor sit amet, consectetur adipiscing elit.
                                In porttitor pulvinar felis vulputate tristique."
                            </h3>
                        </div>
                        <div className="customer">
                            <img className="" src="/bakery1/media/man1.webp" alt="John Doe" />
                            <h5>-John Doe</h5>
                            <p>Bread Lover</p>
                        </div>                 
                </Carousel.Item>
                <Carousel.Item>                   
                        <div className="test-container">
                            <h3>
                                "Lorem ipsum facilisi. Sed aliquam eros sit amet mi egestas mattis et in mauris."
                            </h3>
                        </div>
                        <div className="customer">
                            <img className="" src="/bakery1/media/man3.webp" alt="John Doe" />
                            <h5>-Trevor Stone</h5>
                            <p>Muffin Lover</p>
                        </div>                  
                </Carousel.Item>
                <Carousel.Item>                   
                        <div className="test-container">
                            <h3>
                                "Lorem ipsum non diam sapien. Donec malesuada orci nec malesuada tempus."
                            </h3>
                        </div>
                        <div className="customer">
                            <img className="" src="/bakery1/media/woman1.webp" alt="John Doe" />
                            <h5>-Steph Baker</h5>
                            <p>Cake Lover</p>
                        </div>                  
                </Carousel.Item>
                <Carousel.Item>                   
                        <div className="test-container">
                            <h3>
                                "Lorem ipsum non diam sapien. Donec malesuada orci nec malesuada tempus."
                            </h3>
                        </div>
                        <div className="customer">
                            <img className="" src="/bakery1/media/woman5.webp" alt="John Doe" />
                            <h5>-Trish Smith</h5>
                            <p>Cookie Lover</p>
                        </div>                  
                </Carousel.Item>
            </Carousel>
        </div>
    )
}

export default Testimonies;