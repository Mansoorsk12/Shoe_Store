import mongoose from 'mongoose';

/**
 * Product Schema
 * Represents a sneaker SKU in the SNKS catalog and tracks stock & low-stock alerts.
 */
const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    brand: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1500,
    },
    category: {
      type: String,
      enum: ['Lifestyle', 'Running', 'Court', 'Trail', 'Limited Drop'],
      default: 'Lifestyle',
    },
    images: {
      type: [String],
      default: [],
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    discountedPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    discountPercent: {
      type: Number,
      default: 0,
      min: 0,
      max: 95,
    },
    sizes: {
      type: [String],
      default: ['EU 40', 'EU 41', 'EU 42', 'EU 43', 'EU 44'],
    },
    stock: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    lowStockThreshold: {
      type: Number,
      default: 5,
      min: 0,
    },
    isTrending: {
      type: Boolean,
      default: false,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Automatically keep discountPercent synchronized whenever prices change
productSchema.pre('save', function syncDiscount() {
  if (this.price > 0 && this.discountedPrice <= this.price) {
    this.discountPercent = Math.round(((this.price - this.discountedPrice) / this.price) * 100);
  } else {
    this.discountPercent = 0;
  }
});

export const Product = mongoose.models.Product || mongoose.model('Product', productSchema);
