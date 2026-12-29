import { useEffect, useState } from 'react';
import { Plus, Upload, X } from 'lucide-react';
import { productApi } from '../../services/api';

const BRAND_SUGGESTIONS = ['Nike', 'Adidas', 'Jordan', 'New Balance', 'Puma', 'ASICS', 'Salomon'];
const CATEGORIES = ['Lifestyle', 'Running', 'Court', 'Trail', 'Limited Drop'];

/**
 * ProductFormModal allows administrators to add a new sneaker or edit an existing one,
 * including dynamic shoe sizes, pricing & discount %, stock quantities, threshold alerts,
 * and image file uploads.
 */
export default function ProductFormModal({ open, product, onClose, onSaved }) {
  const isEditing = Boolean(product);

  const [name, setName] = useState('');
  const [brand, setBrand] = useState('Nike');
  const [category, setCategory] = useState('Lifestyle');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('150');
  const [discountPercent, setDiscountPercent] = useState('20');
  const [stock, setStock] = useState('10');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [sizes, setSizes] = useState(['EU 40', 'EU 41', 'EU 42', 'EU 43', 'EU 44']);
  const [newSizeInput, setNewSizeInput] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [isTrending, setIsTrending] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setImageFile(null);
    if (product) {
      setName(product.name || '');
      setBrand(product.brand || 'Nike');
      setCategory(product.category || 'Lifestyle');
      setDescription(product.description || '');
      setPrice(String(product.price ?? 150));
      setDiscountPercent(String(product.discountPercent ?? 0));
      setStock(String(product.stock ?? 0));
      setLowStockThreshold(String(product.lowStockThreshold ?? 5));
      setSizes(product.sizes || ['EU 40', 'EU 41', 'EU 42', 'EU 43']);
      setImageUrl(product.images?.[0] || '');
      setIsTrending(Boolean(product.isTrending));
      setIsFeatured(Boolean(product.isFeatured));
    } else {
      setName('');
      setBrand('Nike');
      setCategory('Lifestyle');
      setDescription('');
      setPrice('150');
      setDiscountPercent('20');
      setStock('12');
      setLowStockThreshold('5');
      setSizes(['EU 40', 'EU 41', 'EU 42', 'EU 43', 'EU 44']);
      setImageUrl('/src/assets/images/sneaker_dunk_panda_1796094870926.jpg');
      setIsTrending(false);
      setIsFeatured(false);
    }
  }, [open, product]);

  if (!open) return null;

  const computedSalePrice = Math.max(
    0,
    Math.round(Number(price || 0) * (1 - Math.min(95, Math.max(0, Number(discountPercent || 0))) / 100))
  );

  const handleAddSize = () => {
    const clean = newSizeInput.trim();
    if (!clean || sizes.includes(clean)) return;
    setSizes((prev) => [...prev, clean]);
    setNewSizeInput('');
  };

  const handleRemoveSize = (target) => {
    setSizes((prev) => prev.filter((s) => s !== target));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (sizes.length === 0) {
      setError('Add at least one available shoe size.');
      return;
    }

    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('name', name);
      formData.append('brand', brand);
      formData.append('category', category);
      formData.append('description', description);
      formData.append('price', price);
      formData.append('discountPercent', discountPercent);
      formData.append('discountedPrice', String(computedSalePrice));
      formData.append('stock', stock);
      formData.append('lowStockThreshold', lowStockThreshold);
      formData.append('sizes', JSON.stringify(sizes));
      formData.append('isTrending', String(isTrending));
      formData.append('isFeatured', String(isFeatured));

      if (imageFile) {
        formData.append('image', imageFile);
      } else if (imageUrl) {
        formData.append('imageUrl', imageUrl);
      }

      if (isEditing) {
        await productApi.update(product._id, formData);
      } else {
        await productApi.create(formData);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-zinc-200 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
          <h2 className="font-display text-2xl font-bold text-zinc-950">
            {isEditing ? 'Edit Sneaker Inventory' : 'Add New Sneaker'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product modal"
            className="text-zinc-400 hover:text-zinc-950"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-zinc-700">Sneaker Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Air Jordan 1 Low"
                className="mt-1 w-full border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-950 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700">Brand</label>
              <input
                list="snks-brand-options"
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="mt-1 w-full border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-950 focus:outline-none"
              />
              <datalist id="snks-brand-options">
                {BRAND_SUGGESTIONS.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-zinc-950 focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-700">Original (€)</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="mt-1 w-full border border-zinc-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700">
                  Discount % (€{computedSalePrice})
                </label>
                <input
                  type="number"
                  min="0"
                  max="95"
                  value={discountPercent}
                  onChange={(e) => setDiscountPercent(e.target.value)}
                  className="mt-1 w-full border border-zinc-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700">Stock Quantity</label>
              <input
                type="number"
                min="0"
                required
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="mt-1 w-full border border-zinc-300 px-3 py-2 text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700">
                Low-Stock Alert Threshold
              </label>
              <input
                type="number"
                min="0"
                required
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
                className="mt-1 w-full border border-zinc-300 px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700">Description</label>
            <textarea
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Materials, silhouette details, and sole technology..."
              className="mt-1 w-full border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-950 focus:outline-none"
            />
          </div>

          {/* Shoe Sizes Manager */}
          <div>
            <label className="block text-xs font-medium text-zinc-700">Available EU Sizes</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {sizes.map((size) => (
                <span
                  key={size}
                  className="inline-flex items-center gap-1.5 border border-zinc-300 bg-zinc-50 px-2.5 py-1 text-xs font-medium"
                >
                  {size}
                  <button
                    type="button"
                    onClick={() => handleRemoveSize(size)}
                    aria-label={`Remove ${size}`}
                    className="text-zinc-500 hover:text-red-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={newSizeInput}
                onChange={(e) => setNewSizeInput(e.target.value)}
                placeholder="e.g. EU 45"
                className="w-36 border border-zinc-300 px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={handleAddSize}
                className="inline-flex items-center gap-1 border border-zinc-300 px-3 py-1.5 text-xs font-semibold hover:border-zinc-950"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Size</span>
              </button>
            </div>
          </div>

          {/* Image Upload or Path */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-zinc-700">
                Upload Product Photo
              </label>
              <label className="mt-1 flex cursor-pointer items-center justify-center gap-2 border border-dashed border-zinc-300 px-3 py-2.5 text-xs text-zinc-700 hover:border-zinc-950">
                <Upload className="h-4 w-4" />
                <span className="truncate">{imageFile ? imageFile.name : 'Choose JPG/PNG/WEBP'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700">
                Or Image URL / Studio Asset
              </label>
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="/src/assets/images/..."
                className="mt-1 w-full border border-zinc-300 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="flex items-center gap-6 pt-1 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isTrending}
                onChange={(e) => setIsTrending(e.target.checked)}
              />
              <span>Show in Trending Drops</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
              />
              <span>Featured Collection</span>
            </label>
          </div>

          <div className="flex justify-end gap-3 border-t border-zinc-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="border border-zinc-300 px-5 py-2.5 text-xs font-semibold text-zinc-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="bg-zinc-950 px-6 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              {saving ? 'Saving...' : isEditing ? 'Update Sneaker' : 'Create Sneaker'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
