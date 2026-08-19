import React from 'react';
import { MDBFooter, MDBContainer, MDBRow, MDBCol, MDBIcon } from 'mdb-react-ui-kit';
import "@fortawesome/fontawesome-free/css/all.min.css";
import "./Footer.css"

export default function App() {
    return (
        <MDBFooter className='text-center text-lg-start text-muted mt-4'>
            <section className='d-flex justify-content-center justify-content-lg-between p-4 border-bottom socials'>
                <div className='me-5 d-none d-lg-block'>
                    <span>Get connected with us on social networks:</span>
                </div>

                <div>
                    <a href='' className='me-4 text-reset'>
                        <MDBIcon fab icon="facebook-f" />
                    </a>
                    <a href='' className='me-4 text-reset'>
                        <MDBIcon fab icon="twitter" />
                    </a>
                    <a href='' className='me-4 text-reset'>
                        <MDBIcon fab icon="google" />
                    </a>
                    <a href='' className='me-4 text-reset'>
                        <MDBIcon fab icon="instagram" />
                    </a>
                    <a href='' className='me-4 text-reset'>
                        <MDBIcon fab icon="linkedin" />
                    </a>
                    <a href='' className='me-4 text-reset'>
                        <MDBIcon fab icon="github" />
                    </a>
                </div>
            </section>

            <section>
                <MDBContainer className='text-center text-md-start contacts'>
                    <MDBRow className='mt-3 row-content'>
                        <MDBCol md="3" lg="4" xl="3" className='mx-auto mb-4'>
                            <h6 className='text-uppercase fw-bold mb-4'>
                                <MDBIcon icon="gem" className="me-3" />
                                My Bakery
                            </h6>
                            <p>
                                Lorem ipsum dolor sit amet, consectetur adipiscing elit. In porttitor pulvinar felis vulputate tristique. Nulla facilisi.
                            </p>
                        </MDBCol>

                        <MDBCol md="2" lg="2" xl="2" className='mx-auto mb-4'>
                            <h6 className='text-uppercase fw-bold mb-4'>Products</h6>
                            <p>Cakes</p>
                            <p>Bread and Croissants</p>
                            <p>Cookies</p>
                            <p>Pies</p>
                            <p>Muffins and Cupcakes</p>
                        </MDBCol>

                        <MDBCol md="3" lg="2" xl="2" className='mx-auto mb-4'>
                            <h6 className='text-uppercase fw-bold mb-4'>Useful links</h6>
                            <p>
                                <a href='#carousel' className='text-reset'>
                                    Home
                                </a>
                            </p>
                            <p>
                                <a href='#about' className='text-reset'>
                                    About Us
                                </a>
                            </p>
                            <p>
                                <a href='#testimonies' className='text-reset'>
                                    Testimonies
                                </a>
                            </p>
                            <p>
                                <a href='#products' className='text-reset'>
                                    Products
                                </a>
                            </p>
                            <p>
                                <a href='#location' className='text-reset'>
                                    Location
                                </a>
                            </p>
                        </MDBCol>

                        <MDBCol md="4" lg="3" xl="3" className='mx-auto mb-md-0 mb-4'>
                            <h6 className='text-uppercase fw-bold mb-4' id='contact'>Contact</h6>
                            <p>
                                <MDBIcon icon="home" className="me-2" />
                                2740 Monroe Ave, Rochester, NY 14618, United States
                            </p>
                            <p>
                                <MDBIcon icon="envelope" className="me-3" />
                                mybakery@gmail.com
                            </p>
                            <p>
                                <MDBIcon icon="phone" className="me-3" /> + 01 234 567 88
                            </p>
                            <p>
                                <MDBIcon icon="print" className="me-3" /> + 01 234 567 89
                            </p>
                        </MDBCol>
                    </MDBRow>
                </MDBContainer>
            </section>

            <div className='text-center p-4 copyright'>
                © {new Date().getFullYear()} Copyright:
                <span> </span>
                <a className='text-reset fw-bold' href=''>
                    mybakery.com
                </a>
            </div>
        </MDBFooter>
    );
}