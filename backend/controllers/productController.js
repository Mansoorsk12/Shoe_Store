import path from 'path';
import { Product } from '../models/Product.js';
import { emitProductChange } from '../sockets/socketHandler.js';
import { handleStockChangeNotifications } from '../services/stockAlertService.js';

/**
 * GET /api/products
 * Public catalog query supporting search, brand, category, size, price range, and sort.
 */
export async function getProducts(req, res) {
  try {
    const {
      search = '',
      brand = '',
      category = '',
      size = '',
      minPrice,
      maxPrice,
      sort = 'featured',
    } = req.query;

    const filter = {};

    if (typeof search === 'string' && search.trim()) {
      const safeRegex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: safeRegex }, { brand: safeRegex }, { description: safeRegex }];
    }

    if (typeof brand === 'string' && brand.trim() && brand !== 'All') {
      filter.brand = brand.trim();
    }

    if (typeof category === 'string' && category.trim() && category !== 'All') {
      filter.category = category.trim();
    }

    if (typeof size === 'string' && size.trim() && size !== 'All') {
      filter.sizes = size.trim();
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.discountedPrice = {};
      if (minPrice !== undefined && !Number.isNaN(Number(minPrice))) {
        filter.discountedPrice.$gte = Number(minPrice);
      }
      if (maxPrice !== undefined && !Number.isNaN(Number(maxPrice))) {
        filter.discountedPrice.$lte = Number(maxPrice);
      }
      if (Object.keys(filter.discountedPrice).length === 0) {
        delete filter.discountedPrice;
      }
    }

    let sortQuery = { isFeatured: -1, createdAt: -1 };
    if (sort === 'newest') sortQuery = { createdAt: -1 };
    if (sort === 'price_asc') sortQuery = { discountedPrice: 1 };
    if (sort === 'price_desc') sortQuery = { discountedPrice: -1 };
    if (sort === 'discount') sortQuery = { discountPercent: -1 };

    const products = await Product.find(filter).sort(sortQuery);
    return res.json({ products });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load products.', error: err.message });
  }
}

/**
 * GET /api/products/:id
 */
export async function getProductById(req, res) {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Sneaker not found.' });
    }
    return res.json({ product });
  } catch {
    return res.status(404).json({ message: 'Sneaker not found.' });
  }
}

function parseSizesInput(rawSizes) {
  if (Array.isArray(rawSizes)) {
    return rawSizes.map((s) => String(s).trim()).filter(Boolean);
  }
  if (typeof rawSizes === 'string') {
    try {
      const parsed = JSON.parse(rawSizes);
      if (Array.isArray(parsed)) return parsed.map((s) => String(s).trim()).filter(Boolean);
    } catch {
      return rawSizes
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return ['EU 40', 'EU 41', 'EU 42', 'EU 43', 'EU 44'];
}

function sanitizeImagePath(url) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/src/assets/images/') ||
    trimmed.startsWith('svg://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  ) {
    return trimmed;
  }
  return '';
}

/**
 * POST /api/products (Admin only)
 */
export async function createProduct(req, res) {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const brand = typeof req.body.brand === 'string' ? req.body.brand.trim() : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
    const category = typeof req.body.category === 'string' ? req.body.category.trim() : 'Lifestyle';

    const price = Number(req.body.price);
    let discountedPrice =
      req.body.discountedPrice !== undefined && req.body.discountedPrice !== ''
        ? Number(req.body.discountedPrice)
        : price;

    // If discountPercent is sent instead of discountedPrice, derive discountedPrice
    if (
      req.body.discountPercent !== undefined &&
      req.body.discountPercent !== '' &&
      (req.body.discountedPrice === undefined || req.body.discountedPrice === '')
    ) {
      const pct = Math.min(95, Math.max(0, Number(req.body.discountPercent) || 0));
      discountedPrice = Math.round(price * (1 - pct / 100));
    }

    const stock = Math.max(0, Number(req.body.stock) || 0);
    const lowStockThreshold = Math.max(0, Number(req.body.lowStockThreshold) || 5);
    const sizes = parseSizesInput(req.body.sizes);
    const isTrending = req.body.isTrending === true || req.body.isTrending === 'true';
    const isFeatured = req.body.isFeatured === true || req.body.isFeatured === 'true';

    if (!name || !brand || !description || Number.isNaN(price) || price <= 0) {
      return res.status(400).json({
        message: 'Name, brand, description, and a valid price are required.',
      });
    }

    const images = [];
    if (req.file) {
      images.push(`/uploads/${path.basename(req.file.filename)}`);
    }
    if (req.body.imageUrl) {
      const safe = sanitizeImagePath(req.body.imageUrl);
      if (safe) images.push(safe);
    }
    if (images.length === 0) {
      images.push('svg://salomon-xt6');
    }

    const product = await Product.create({
      name,
      brand,
      description,
      category,
      images,
      price,
      discountedPrice: Math.min(price, Math.max(0, discountedPrice)),
      sizes,
      stock,
      lowStockThreshold,
      isTrending,
      isFeatured,
    });

    emitProductChange('created', product);
    await handleStockChangeNotifications(product);

    return res.status(201).json({ product });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to create sneaker.', error: err.message });
  }
}

/**
 * PUT /api/products/:id (Admin only)
 */
export async function updateProduct(req, res) {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Sneaker not found.' });
    }

    if (typeof req.body.name === 'string' && req.body.name.trim()) {
      product.name = req.body.name.trim();
    }
    if (typeof req.body.brand === 'string' && req.body.brand.trim()) {
      product.brand = req.body.brand.trim();
    }
    if (typeof req.body.description === 'string' && req.body.description.trim()) {
      product.description = req.body.description.trim();
    }
    if (typeof req.body.category === 'string' && req.body.category.trim()) {
      product.category = req.body.category.trim();
    }
    if (req.body.price !== undefined && !Number.isNaN(Number(req.body.price))) {
      product.price = Math.max(0, Number(req.body.price));
    }
    if (
      req.body.discountedPrice !== undefined &&
      req.body.discountedPrice !== '' &&
      !Number.isNaN(Number(req.body.discountedPrice))
    ) {
      product.discountedPrice = Math.min(product.price, Math.max(0, Number(req.body.discountedPrice)));
    } else if (
      req.body.discountPercent !== undefined &&
      req.body.discountPercent !== '' &&
      !Number.isNaN(Number(req.body.discountPercent))
    ) {
      const pct = Math.min(95, Math.max(0, Number(req.body.discountPercent)));
      product.discountedPrice = Math.round(product.price * (1 - pct / 100));
    }

    if (req.body.sizes !== undefined) {
      product.sizes = parseSizesInput(req.body.sizes);
    }
    if (req.body.stock !== undefined && !Number.isNaN(Number(req.body.stock))) {
      product.stock = Math.max(0, Number(req.body.stock));
    }
    if (
      req.body.lowStockThreshold !== undefined &&
      !Number.isNaN(Number(req.body.lowStockThreshold))
    ) {
      product.lowStockThreshold = Math.max(0, Number(req.body.lowStockThreshold));
    }
    if (req.body.isTrending !== undefined) {
      product.isTrending = req.body.isTrending === true || req.body.isTrending === 'true';
    }
    if (req.body.isFeatured !== undefined) {
      product.isFeatured = req.body.isFeatured === true || req.body.isFeatured === 'true';
    }

    if (req.file) {
      product.images = [`/uploads/${path.basename(req.file.filename)}`];
    } else if (req.body.imageUrl) {
      const safe = sanitizeImagePath(req.body.imageUrl);
      if (safe) product.images = [safe];
    }

    await product.save();

    emitProductChange('updated', product);
    await handleStockChangeNotifications(product);

    return res.json({ product });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to update sneaker.', error: err.message });
  }
}

/**
 * DELETE /api/products/:id (Admin only)
 */
export async function deleteProduct(req, res) {
  try {
    const deleted = await Product.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Sneaker not found.' });
    }
    emitProductChange('deleted', { productId: req.params.id });
    return res.json({ message: 'Product deleted.' });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to delete sneaker.', error: err.message });
  }
}
