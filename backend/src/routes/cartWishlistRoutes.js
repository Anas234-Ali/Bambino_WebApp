import { Router } from 'express';
import {
  addCartItem,
  clearCart,
  getCart,
  removeCartItem,
  syncGuestCart,
  updateCartItem,
} from '../controllers/cartController.js';
import {
  addToWishlist,
  getWishlist,
  removeFromWishlist,
} from '../controllers/wishlistController.js';
import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import {
  cartItemInputSchema,
  cartSyncSchema,
  cartUpdateQtySchema,
} from '../validators/storeValidators.js';

export const cartRouter = Router();
cartRouter.use(authenticate);
cartRouter.get('/', getCart);
cartRouter.post('/items', validate(cartItemInputSchema), addCartItem);
cartRouter.post('/sync', validate(cartSyncSchema), syncGuestCart);
cartRouter.put('/items/:productId/:variantKey', validate(cartUpdateQtySchema), updateCartItem);
cartRouter.delete('/items/:productId/:variantKey', removeCartItem);
cartRouter.delete('/', clearCart);

export const wishlistRouter = Router();
wishlistRouter.use(authenticate);
wishlistRouter.get('/', getWishlist);
wishlistRouter.post('/', addToWishlist);
wishlistRouter.delete('/:productId', removeFromWishlist);
