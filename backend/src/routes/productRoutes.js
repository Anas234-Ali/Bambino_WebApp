import { Router } from 'express';
import {
  createProduct,
  deleteProduct,
  duplicateProduct,
  getProduct,
  listProducts,
  updateProduct,
} from '../controllers/productController.js';
import { createProductReview, listProductReviews } from '../controllers/reviewController.js';
import { authenticate, optionalAuth } from '../middleware/authenticate.js';
import { requirePermission } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import {
  createProductReviewSchema,
  productCreateSchema,
  productUpdateSchema,
} from '../validators/storeValidators.js';

const router = Router();

router.get('/', optionalAuth, listProducts);
router.get('/:id', optionalAuth, getProduct);
router.get('/:id/reviews', listProductReviews);
router.post('/:id/reviews', optionalAuth, validate(createProductReviewSchema), createProductReview);

router.post('/', authenticate, requirePermission('products:write'), validate(productCreateSchema), createProduct);
router.put('/:id', authenticate, requirePermission('products:write'), validate(productUpdateSchema), updateProduct);
router.post('/:id/duplicate', authenticate, requirePermission('products:write'), duplicateProduct);
router.delete('/:id', authenticate, requirePermission('products:write'), deleteProduct);

export default router;
