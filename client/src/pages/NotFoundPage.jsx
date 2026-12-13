import { Link } from "react-router";

const NotFoundPage = () => (
  <main className="d-flex flex-column justify-content-center align-items-center vh-100 text-center px-3">
    <h1 className="display-5 fw-bold">Page not found</h1>
    <p className="lead">Sorry, we couldn&apos;t find what you were looking for.</p>
    <Link to="/" className="btn btn-dark">
      Back to My Bakery
    </Link>
  </main>
);

export default NotFoundPage;
