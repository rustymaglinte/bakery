// Initial inventory inserted by `npm run seed` when the products table is empty.
// `image` is a file in ./images. `maxPerOrder` overrides the category default.
export const seedCategories = [
  { key: "cakes", label: "Cakes", heading: "Delicious Cakes", sortOrder: 1, defaultMaxPerOrder: 2, requiresPrepayment: true },
  { key: "breads", label: "Breads & Pastries", heading: "Fresh Breads and Pastries", sortOrder: 2, defaultMaxPerOrder: 24, requiresPrepayment: false },
  { key: "cookies", label: "Cookies", heading: "Crunchy Cookies", sortOrder: 3, defaultMaxPerOrder: 24, requiresPrepayment: false },
  { key: "pies", label: "Pies & Tarts", heading: "Tasty Pies and Tarts", sortOrder: 4, defaultMaxPerOrder: 2, requiresPrepayment: false },
  { key: "muffins", label: "Muffins & Cupcakes", heading: "Fluffy Muffins and Cupcakes", sortOrder: 5, defaultMaxPerOrder: 24, requiresPrepayment: false },
];

export const seedProducts = [
  {
    category: "cakes",
    name: "Chocolate Orange Torte",
    description:
      "Dark chocolate sponge under a glossy mirror glaze, finished with candied orange slices and hazelnuts.",
    priceCents: 4800,
    image: "cake3.webp",
  },
  {
    category: "cakes",
    name: "Chocolate Drip Cake",
    description:
      "Layers of moist chocolate cake and whipped chocolate buttercream with a ganache drip.",
    priceCents: 5500,
    image: "cake2.webp",
  },
  {
    category: "cakes",
    name: "Mocha Truffle Cake",
    description:
      "Chocolate sponge and coffee mousse wrapped in ganache, topped with chocolate curls and coffee beans.",
    priceCents: 5200,
    image: "cake4.webp",
  },
  {
    category: "cakes",
    name: "Floral Celebration Cake",
    description:
      "Two tiers of vanilla sponge in smooth fondant with handmade sugar flowers. Made to order.",
    priceCents: 12000,
    image: "cake1.webp",
  },
  {
    category: "cakes",
    name: "Strawberry Chocolate Mousse Cake",
    description:
      "Vanilla sponge layered with chocolate mousse, crowned with fresh strawberries and cream rosettes.",
    priceCents: 5800,
    image: "cake5.webp",
  },
  {
    category: "cakes",
    name: "Peach & Berry Cream Cake",
    description:
      "Light sponge spread with whipped cream and topped with glazed peaches and fresh currants.",
    priceCents: 4500,
    image: "cake6.webp",
  },
  {
    category: "breads",
    name: "Butter Croissant",
    description:
      "Hand-laminated with real butter for a crisp, flaky shell and a soft, airy center.",
    priceCents: 375,
    image: "bread4.webp",
  },
  {
    category: "breads",
    name: "Croissant Basket (6)",
    maxPerOrder: 4,
    description:
      "Half a dozen of our golden croissants, baked fresh every morning.",
    priceCents: 2000,
    image: "bread6.webp",
  },
  {
    category: "breads",
    name: "Cinnamon Sugar Morning Bun",
    description:
      "Flaky pastry rolled with cinnamon sugar and baked until caramelized at the edges.",
    priceCents: 450,
    image: "bread1.webp",
  },
  {
    category: "breads",
    name: "Classic White Loaf",
    description:
      "A soft, tender everyday loaf with a golden crust, perfect for sandwiches and toast.",
    priceCents: 600,
    image: "bread9.webp",
  },
  {
    category: "breads",
    name: "Crusty French Rolls (2)",
    maxPerOrder: 12,
    description:
      "Flour-dusted rolls with a crackling crust and an open, chewy crumb.",
    priceCents: 400,
    image: "bread2.webp",
  },
  {
    category: "breads",
    name: "Cream Puffs (6)",
    maxPerOrder: 4,
    description:
      "Light choux pastry filled with vanilla cream and dusted with powdered sugar.",
    priceCents: 1200,
    image: "bread10.webp",
  },
  {
    category: "cookies",
    name: "Chewy Chocolate Chip",
    description:
      "Brown-butter dough loaded with semisweet chocolate chunks and soft in the middle.",
    priceCents: 275,
    image: "cookie3.webp",
  },
  {
    category: "cookies",
    name: "Crispy Chocolate Chip",
    description:
      "A thinner, crunchier take on the classic, with golden edges and plenty of chips.",
    priceCents: 250,
    image: "cookie2.webp",
  },
  {
    category: "cookies",
    name: "Spiced Heart Cookies",
    description:
      "Crisp heart-shaped cookies with cinnamon and ginger and a sprinkle of sugar.",
    priceCents: 225,
    image: "cookie1.webp",
  },
  {
    category: "cookies",
    name: "Smiley Sandwich Cookies",
    description:
      "Buttery shortbread faces sandwiched with chocolate cream. A favorite with kids.",
    priceCents: 200,
    image: "cookie4.webp",
  },
  {
    category: "cookies",
    name: "Ginger Molasses Cookies",
    description:
      "Chewy cookies with a crackly sugar top, dark molasses and warm spices.",
    priceCents: 250,
    image: "cookie5.webp",
  },
  {
    category: "pies",
    name: "Apricot Lattice Tart",
    description:
      "Buttery shortcrust filled with apricot preserves under a sugar-crusted lattice.",
    priceCents: 3200,
    image: "pie1.webp",
  },
  {
    category: "pies",
    name: "Classic Apple Pie",
    description:
      "Cinnamon-spiced apples under a woven lattice crust, finished with powdered sugar.",
    priceCents: 3000,
    image: "pie3.webp",
  },
  {
    category: "pies",
    name: "Mini Apple Tarts (2)",
    maxPerOrder: 5,
    description:
      "Individual lattice-topped tarts with a spiced apple filling.",
    priceCents: 900,
    image: "pie4.webp",
  },
  {
    category: "pies",
    name: "Fruit & Prune Tartlet",
    maxPerOrder: 5,
    description:
      "A rustic tartlet with caramelized fruit, prunes and candied orange peel.",
    priceCents: 550,
    image: "pie2.webp",
  },
  {
    category: "pies",
    name: "Spinach & Bacon Quiche",
    description:
      "Savory egg custard with spinach, smoky bacon and roasted peppers in a flaky crust.",
    priceCents: 2600,
    image: "pie5.webp",
  },
  {
    category: "muffins",
    name: "Banana Muffin",
    description:
      "Made with ripe bananas for natural sweetness and topped with a toasted almond.",
    priceCents: 350,
    image: "muffin4.webp",
  },
  {
    category: "muffins",
    name: "Banana Chocolate Chip Muffin",
    description:
      "Our banana muffin with dark chocolate chips in every bite.",
    priceCents: 375,
    image: "muffin5.webp",
  },
  {
    category: "muffins",
    name: "Double Chocolate Muffin",
    description:
      "Rich cocoa muffin with a crackly top and melted chocolate inside.",
    priceCents: 375,
    image: "muffin3.webp",
  },
  {
    category: "muffins",
    name: "Almond Coconut Muffin",
    description:
      "Nutty and moist, topped with toasted almond flakes and coconut.",
    priceCents: 375,
    image: "muffin2.webp",
  },
  {
    category: "muffins",
    name: "Earl Grey Cupcake",
    description:
      "Tea-infused vanilla sponge with a swirl of buttercream and a silver sugar pearl.",
    priceCents: 425,
    image: "muffin1.webp",
  },
];
