import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

const EMPTY_CART = {
  restaurant: null,
  items: [],
  itemCount: 0,
  pricing: { currency: 'INR', subtotal: 0, deliveryFee: 0, taxes: 0, total: 0 },
  etaMinutes: null,
  distanceKm: null,
  allItemsSafe: true,
  safetyWarnings: [],
  requiresHighValueConfirmation: false,
};

export function CartProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [cart, setCart] = useState(EMPTY_CART);
  const [loading, setLoading] = useState(false);

  const fetchCart = useCallback(async () => {
    if (!isAuthenticated) {
      setCart(EMPTY_CART);
      return EMPTY_CART;
    }
    setLoading(true);
    try {
      const { data } = await api.get('/cart');
      setCart(data.cart);
      return data.cart;
    } catch {
      return EMPTY_CART;
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchCart();
  }, [fetchCart]);

  const addItem = useCallback(async (payload) => {
    const { data } = await api.post('/cart/items', payload);
    setCart(data.cart);
    return data.cart;
  }, []);

  const updateQuantity = useCallback(async (dishId, quantity) => {
    const { data } = await api.patch(`/cart/items/${encodeURIComponent(dishId)}`, { quantity });
    setCart(data.cart);
    return data.cart;
  }, []);

  const removeItem = useCallback(async (dishId) => {
    const { data } = await api.delete(`/cart/items/${encodeURIComponent(dishId)}`);
    setCart(data.cart);
    return data.cart;
  }, []);

  const clearCart = useCallback(async () => {
    const { data } = await api.delete('/cart');
    setCart(data.cart);
    return data.cart;
  }, []);

  return (
    <CartContext.Provider
      value={{
        cart,
        loading,
        setCart,
        fetchCart,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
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
