import { useState } from "react";
import { FaShoppingBag } from "react-icons/fa";
import { useCart } from "./cartContext";
import CartDrawer from "./CartDrawer";
import "./cart.css";

// Floating "Your order (n)" button; opens the cart drawer.
export default function CartButton() {
  const { count } = useCart();
  const [open, setOpen] = useState(false);
  if (count === 0 && !open) return null;

  return (
    <>
      <button type="button" className="cart-button" onClick={() => setOpen(true)}>
        <FaShoppingBag aria-hidden="true" />
        <span>Your order</span>
        <span className="cart-count" aria-label={`${count} items`}>
          {count}
        </span>
      </button>
      <CartDrawer show={open} onHide={() => setOpen(false)} />
    </>
  );
}
