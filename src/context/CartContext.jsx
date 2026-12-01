import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const CartContext = createContext(null);
const CART_STORAGE_KEY = 'snks_cart_items';

/**
 * CartProvider manages the shopper's bag items, drawer visibility,
 * quantity adjustments, and live stock synchronization.
 */
export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items]);

  const addItem = useCallback((product, size, quantity = 1) => {
    if (!product || product.stock <= 0) return;

    setItems((prev) => {
      const existingIndex = prev.findIndex(
        (item) => item.productId === product._id && item.size === size
      );
      if (existingIndex > -1) {
        const next = [...prev];
        const newQty = Math.min(product.stock, next[existingIndex].quantity + quantity);
        next[existingIndex] = {
          ...next[existingIndex],
          quantity: newQty,
          maxStock: product.stock,
          unitPrice: product.discountedPrice,
        };
        return next;
      }

      return [
        ...prev,
        {
          productId: product._id,
          name: product.name,
          brand: product.brand,
          image: product.images?.[0] || '',
          size,
          quantity: Math.min(product.stock, quantity),
          maxStock: product.stock,
          unitPrice: product.discountedPrice,
          originalPrice: product.price,
        },
      ];
    });
    setDrawerOpen(true);
  }, []);

  const updateQuantity = useCallback((productId, size, nextQty) => {
    setItems((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId || item.size !== size) return item;
          const clamped = Math.min(item.maxStock || 99, nextQty);
          return { ...item, quantity: clamped };
        })
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const removeItem = useCallback((productId, size) => {
    setItems((prev) =>
      prev.filter((item) => !(item.productId === productId && item.size === size))
    );
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  // Sync live stock/price updates from Socket.IO into items currently sitting in the bag
  const syncProductStockInCart = useCallback((stockUpdate) => {
    setItems((prev) =>
      prev
        .map((item) => {
          if (item.productId !== stockUpdate.productId) return item;
          return {
            ...item,
            maxStock: stockUpdate.stock,
            quantity: Math.min(item.quantity, stockUpdate.stock),
            unitPrice: stockUpdate.discountedPrice ?? item.unitPrice,
          };
        })
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        totalCount,
        subtotal,
        drawerOpen,
        setDrawerOpen,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        syncProductStockInCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
