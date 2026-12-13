import { useState } from "react";
import Spinner from "react-bootstrap/Spinner";
import Button from "react-bootstrap/Button";
import ProductGrid from "./ProductGrid";
import useProducts from "../hooks/useProducts";
import useCategories from "../hooks/useCategories";
import "./Products.css";

const Products = () => {
  const { products, loading: productsLoading, error: productsError, reload: reloadProducts } = useProducts();
  const { categories, loading: categoriesLoading, error: categoriesError, reload: reloadCategories } =
    useCategories();
  const [selectedKey, setSelectedKey] = useState(null);

  const loading = productsLoading || categoriesLoading;
  const error = productsError || categoriesError;
  const activeCategory = categories.find((c) => c.key === selectedKey) ?? categories[0];
  const visibleProducts = activeCategory
    ? products.filter((p) => p.category === activeCategory.key)
    : [];

  let panel;
  if (loading) {
    panel = (
      <div className="product-status" role="status">
        <Spinner animation="border" size="sm" className="me-2" aria-hidden="true" />
        Loading our menu…
      </div>
    );
  } else if (error) {
    panel = (
      <div className="product-status" role="alert">
        <p>Sorry, we couldn&apos;t load the menu right now.</p>
        <Button
          variant="dark"
          size="sm"
          onClick={() => {
            if (productsError) reloadProducts();
            if (categoriesError) reloadCategories();
          }}
        >
          Try again
        </Button>
      </div>
    );
  } else if (visibleProducts.length === 0) {
    panel = (
      <p className="product-status">
        Nothing in this category today. Check back soon!
      </p>
    );
  } else {
    // key forces a remount so the fade-in animation replays on tab change
    panel = (
      <ProductGrid
        key={activeCategory.key}
        title={activeCategory.heading}
        products={visibleProducts}
      />
    );
  }

  return (
    <section id="products">
      <h2 className="product-title">What we offer..</h2>

      {categories.length > 0 && (
        <div className="product-tabs" role="tablist" aria-label="Product categories">
          {categories.map((c) => {
            const selected = c.key === activeCategory?.key;
            return (
              <button
                key={c.key}
                id={`tab-${c.key}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls="product-panel"
                className={`product-tab ${selected ? "active" : ""}`}
                onClick={() => setSelectedKey(c.key)}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      )}

      <div
        id="product-panel"
        role="tabpanel"
        aria-labelledby={activeCategory ? `tab-${activeCategory.key}` : undefined}
        aria-busy={loading}
        className="product-panel"
      >
        {panel}
      </div>
    </section>
  );
};

export default Products;
