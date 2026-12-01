import { Product } from '../models/Product.js';

/**
 * Initial SNKS catalog seed inspired by the reference storefront.
 * Runs automatically only when the products collection is empty.
 */
const INITIAL_PRODUCTS = [
  {
    name: 'New Balance 2002R Protection Grey',
    brand: 'New Balance',
    description:
      'Technical comfort meets a timeless grey suede and breathable mesh finish. Sculpted N-ergy outsole delivers all-day street cushioning.',
    category: 'Running',
    images: ['/src/assets/images/sneaker_nb_grey_1796094870336.jpg'],
    price: 160,
    discountedPrice: 80,
    sizes: ['EU 40', 'EU 41', 'EU 42', 'EU 43', 'EU 44'],
    stock: 14,
    lowStockThreshold: 5,
    isTrending: true,
    isFeatured: true,
  },
  {
    name: 'Air Jordan 1 Low Black Toe',
    brand: 'Jordan',
    description:
      'Court heritage, street energy. Full-grain black and crisp white leather with an encapsulated Air-Sole unit and low-cut collar.',
    category: 'Court',
    images: ['/src/assets/images/sneaker_court_low_1796094870492.jpg'],
    price: 150,
    discountedPrice: 90,
    sizes: ['EU 41', 'EU 42', 'EU 43', 'EU 44', 'EU 45'],
    stock: 4,
    lowStockThreshold: 5,
    isTrending: true,
    isFeatured: true,
  },
  {
    name: 'adidas Samba OG Classic Gum',
    brand: 'Adidas',
    description:
      'The terrace icon, reworked for everyday rotation. Supple white leather upper, suede T-toe overlay, serrated black stripes, and natural gum rubber sole.',
    category: 'Lifestyle',
    images: ['/src/assets/images/sneaker_terrace_gum_1796094870727.jpg'],
    price: 120,
    discountedPrice: 60,
    sizes: ['EU 39', 'EU 40', 'EU 41', 'EU 42', 'EU 43'],
    stock: 19,
    lowStockThreshold: 5,
    isTrending: true,
    isFeatured: false,
  },
  {
    name: 'Nike Dunk Low Retro Monochrome',
    brand: 'Nike',
    description:
      'A streetwear staple in a crisp white and black leather colorway. Padded low-cut collar and perforated toe box built for daily wear.',
    category: 'Limited Drop',
    images: ['/src/assets/images/sneaker_dunk_panda_1796094870926.jpg'],
    price: 140,
    discountedPrice: 70,
    sizes: ['EU 40', 'EU 41', 'EU 42', 'EU 43', 'EU 44'],
    stock: 3,
    lowStockThreshold: 5,
    isTrending: true,
    isFeatured: true,
  },
  {
    name: 'ASICS GEL-KAYANO 14 Metallic Silver',
    brand: 'ASICS',
    description:
      'A silver mesh runner with a distinctly early-2000s attitude. Layered metallic overlays paired with dual GEL cushioning pods.',
    category: 'Running',
    images: ['/src/assets/images/sneaker_silver_runner_1796094870965.jpg'],
    price: 150,
    discountedPrice: 60,
    sizes: ['EU 39', 'EU 40', 'EU 42', 'EU 43', 'EU 44'],
    stock: 11,
    lowStockThreshold: 4,
    isTrending: false,
    isFeatured: true,
  },
  {
    name: 'Salomon XT-6 Slate Trail',
    brand: 'Salomon',
    description:
      'Trail-built performance engineered for the city. Abrasion-resistant TPU film, Quicklace system, and Agile Chassis stability.',
    category: 'Trail',
    images: ['svg://salomon-xt6'],
    price: 180,
    discountedPrice: 108,
    sizes: ['EU 40', 'EU 41', 'EU 42', 'EU 43', 'EU 44'],
    stock: 8,
    lowStockThreshold: 4,
    isTrending: false,
    isFeatured: false,
  },
  {
    name: 'Puma Palermo Leather Terracotta',
    brand: 'Puma',
    description:
      'Archive terrace silhouette featuring soft tumbled leather, signature foil branding, and a low-profile gum cupsole.',
    category: 'Lifestyle',
    images: ['svg://puma-palermo'],
    price: 110,
    discountedPrice: 66,
    sizes: ['EU 39', 'EU 40', 'EU 41', 'EU 42'],
    stock: 0,
    lowStockThreshold: 3,
    isTrending: false,
    isFeatured: false,
  },
  {
    name: 'Nike Air Max 1 ’86 Obsidian',
    brand: 'Nike',
    description:
      'Visible Air pioneer sculpted with crisp nubuck mudguards, breathable mesh vamp, and retro big-bubble heel window.',
    category: 'Limited Drop',
    images: ['/src/assets/images/hero_snks_editorial_1796094870861.jpg'],
    price: 170,
    discountedPrice: 119,
    sizes: ['EU 41', 'EU 42', 'EU 43', 'EU 44'],
    stock: 6,
    lowStockThreshold: 5,
    isTrending: true,
    isFeatured: false,
  },
];

export async function seedDatabase() {
  const existingCount = await Product.countDocuments();
  if (existingCount === 0) {
    await Product.insertMany(INITIAL_PRODUCTS);
    console.log(`[SNKS] Seeded ${INITIAL_PRODUCTS.length} initial sneaker products.`);
  }
}
