import { useState } from "react";
import ProductGrid from "./ProductGrid";
import useProducts from "../hooks/useProducts";
import { categories } from "../data/categories";
import "./Products.css";

const Products = () => {
  const { products } = useProducts();
  const [activeKey, setActiveKey] = useState(categories[0].key);

  const activeCategory = categories.find((c) => c.key === activeKey);
  const visibleProducts = products.filter((p) => p.category === activeKey);

  return (
    <section id="products">
      <h2 className="product-title">What we offer..</h2>

      <div className="product-tabs" role="tablist" aria-label="Product categories">
        {categories.map((c) => (
          <button
            key={c.key}
            id={`tab-${c.key}`}
            type="button"
            role="tab"
            aria-selected={c.key === activeKey}
            aria-controls="product-panel"
            className={`product-tab ${c.key === activeKey ? "active" : ""}`}
            onClick={() => setActiveKey(c.key)}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div
        id="product-panel"
        role="tabpanel"
        aria-labelledby={`tab-${activeKey}`}
        className="product-panel"
      >
        {/* key forces a remount so the fade-in animation replays on tab change */}
        <ProductGrid
          key={activeKey}
          title={activeCategory.heading}
          products={visibleProducts}
        />
      </div>
    </section>
  );
};

export default Products;
