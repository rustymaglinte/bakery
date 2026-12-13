// Seed inventory. Each record has the shape the products API will return:
// { id, category, name, description, price, image }
// `price` is a number in US dollars; format it for display with formatPrice().
import cake1 from "../assets/images/cake1.webp";
import cake2 from "../assets/images/cake2.webp";
import cake3 from "../assets/images/cake3.webp";
import cake4 from "../assets/images/cake4.webp";
import cake5 from "../assets/images/cake5.webp";
import cake6 from "../assets/images/cake6.webp";
import bread1 from "../assets/images/bread1.webp";
import bread2 from "../assets/images/bread2.webp";
import bread4 from "../assets/images/bread4.webp";
import bread6 from "../assets/images/bread6.webp";
import bread9 from "../assets/images/bread9.webp";
import bread10 from "../assets/images/bread10.webp";
import cookie1 from "../assets/images/cookie1.webp";
import cookie2 from "../assets/images/cookie2.webp";
import cookie3 from "../assets/images/cookie3.webp";
import cookie4 from "../assets/images/cookie4.webp";
import cookie5 from "../assets/images/cookie5.webp";
import pie1 from "../assets/images/pie1.webp";
import pie2 from "../assets/images/pie2.webp";
import pie3 from "../assets/images/pie3.webp";
import pie4 from "../assets/images/pie4.webp";
import pie5 from "../assets/images/pie5.webp";
import muffin1 from "../assets/images/muffin1.webp";
import muffin2 from "../assets/images/muffin2.webp";
import muffin3 from "../assets/images/muffin3.webp";
import muffin4 from "../assets/images/muffin4.webp";
import muffin5 from "../assets/images/muffin5.webp";

export const products = [
  // Cakes
  {
    id: 1,
    category: "cakes",
    name: "Chocolate Orange Torte",
    description:
      "Dark chocolate sponge under a glossy mirror glaze, finished with candied orange slices and hazelnuts.",
    price: 48,
    image: cake3,
  },
  {
    id: 2,
    category: "cakes",
    name: "Chocolate Drip Cake",
    description:
      "Layers of moist chocolate cake and whipped chocolate buttercream with a ganache drip.",
    price: 55,
    image: cake2,
  },
  {
    id: 3,
    category: "cakes",
    name: "Mocha Truffle Cake",
    description:
      "Chocolate sponge and coffee mousse wrapped in ganache, topped with chocolate curls and coffee beans.",
    price: 52,
    image: cake4,
  },
  {
    id: 4,
    category: "cakes",
    name: "Floral Celebration Cake",
    description:
      "Two tiers of vanilla sponge in smooth fondant with handmade sugar flowers. Made to order.",
    price: 120,
    image: cake1,
  },
  {
    id: 5,
    category: "cakes",
    name: "Strawberry Chocolate Mousse Cake",
    description:
      "Vanilla sponge layered with chocolate mousse, crowned with fresh strawberries and cream rosettes.",
    price: 58,
    image: cake5,
  },
  {
    id: 6,
    category: "cakes",
    name: "Peach & Berry Cream Cake",
    description:
      "Light sponge spread with whipped cream and topped with glazed peaches and fresh currants.",
    price: 45,
    image: cake6,
  },

  // Breads & pastries
  {
    id: 7,
    category: "breads",
    name: "Butter Croissant",
    description:
      "Hand-laminated with real butter for a crisp, flaky shell and a soft, airy center.",
    price: 3.75,
    image: bread4,
  },
  {
    id: 8,
    category: "breads",
    name: "Croissant Basket (6)",
    description: "Half a dozen of our golden croissants, baked fresh every morning.",
    price: 20,
    image: bread6,
  },
  {
    id: 9,
    category: "breads",
    name: "Cinnamon Sugar Morning Bun",
    description:
      "Flaky pastry rolled with cinnamon sugar and baked until caramelized at the edges.",
    price: 4.5,
    image: bread1,
  },
  {
    id: 10,
    category: "breads",
    name: "Classic White Loaf",
    description:
      "A soft, tender everyday loaf with a golden crust, perfect for sandwiches and toast.",
    price: 6,
    image: bread9,
  },
  {
    id: 11,
    category: "breads",
    name: "Crusty French Rolls (2)",
    description: "Flour-dusted rolls with a crackling crust and an open, chewy crumb.",
    price: 4,
    image: bread2,
  },
  {
    id: 12,
    category: "breads",
    name: "Cream Puffs (6)",
    description:
      "Light choux pastry filled with vanilla cream and dusted with powdered sugar.",
    price: 12,
    image: bread10,
  },

  // Cookies
  {
    id: 13,
    category: "cookies",
    name: "Chewy Chocolate Chip",
    description:
      "Brown-butter dough loaded with semisweet chocolate chunks and soft in the middle.",
    price: 2.75,
    image: cookie3,
  },
  {
    id: 14,
    category: "cookies",
    name: "Crispy Chocolate Chip",
    description:
      "A thinner, crunchier take on the classic, with golden edges and plenty of chips.",
    price: 2.5,
    image: cookie2,
  },
  {
    id: 15,
    category: "cookies",
    name: "Spiced Heart Cookies",
    description:
      "Crisp heart-shaped cookies with cinnamon and ginger and a sprinkle of sugar.",
    price: 2.25,
    image: cookie1,
  },
  {
    id: 16,
    category: "cookies",
    name: "Smiley Sandwich Cookies",
    description:
      "Buttery shortbread faces sandwiched with chocolate cream. A favorite with kids.",
    price: 2,
    image: cookie4,
  },
  {
    id: 17,
    category: "cookies",
    name: "Ginger Molasses Cookies",
    description:
      "Chewy cookies with a crackly sugar top, dark molasses and warm spices.",
    price: 2.5,
    image: cookie5,
  },

  // Pies & tarts
  {
    id: 18,
    category: "pies",
    name: "Apricot Lattice Tart",
    description:
      "Buttery shortcrust filled with apricot preserves under a sugar-crusted lattice.",
    price: 32,
    image: pie1,
  },
  {
    id: 19,
    category: "pies",
    name: "Classic Apple Pie",
    description:
      "Cinnamon-spiced apples under a woven lattice crust, finished with powdered sugar.",
    price: 30,
    image: pie3,
  },
  {
    id: 20,
    category: "pies",
    name: "Mini Apple Tarts (2)",
    description: "Individual lattice-topped tarts with a spiced apple filling.",
    price: 9,
    image: pie4,
  },
  {
    id: 21,
    category: "pies",
    name: "Fruit & Prune Tartlet",
    description:
      "A rustic tartlet with caramelized fruit, prunes and candied orange peel.",
    price: 5.5,
    image: pie2,
  },
  {
    id: 22,
    category: "pies",
    name: "Spinach & Bacon Quiche",
    description:
      "Savory egg custard with spinach, smoky bacon and roasted peppers in a flaky crust.",
    price: 26,
    image: pie5,
  },

  // Muffins & cupcakes
  {
    id: 23,
    category: "muffins",
    name: "Banana Muffin",
    description:
      "Made with ripe bananas for natural sweetness and topped with a toasted almond.",
    price: 3.5,
    image: muffin4,
  },
  {
    id: 24,
    category: "muffins",
    name: "Banana Chocolate Chip Muffin",
    description: "Our banana muffin with dark chocolate chips in every bite.",
    price: 3.75,
    image: muffin5,
  },
  {
    id: 25,
    category: "muffins",
    name: "Double Chocolate Muffin",
    description:
      "Rich cocoa muffin with a crackly top and melted chocolate inside.",
    price: 3.75,
    image: muffin3,
  },
  {
    id: 26,
    category: "muffins",
    name: "Almond Coconut Muffin",
    description:
      "Nutty and moist, topped with toasted almond flakes and coconut.",
    price: 3.75,
    image: muffin2,
  },
  {
    id: 27,
    category: "muffins",
    name: "Earl Grey Cupcake",
    description:
      "Tea-infused vanilla sponge with a swirl of buttercream and a silver sugar pearl.",
    price: 4.25,
    image: muffin1,
  },
];
