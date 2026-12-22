import { Router } from 'express';
import {
  createGalleryReview,
  deleteReview,
  listGalleryReviews,
  updateGalleryReview,
} from '../controllers/reviewController.js';
import { authenticate, optionalAuth } from '../middleware/authenticate.js';
import { requirePermission } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import {
  createGalleryReviewSchema,
  updateGalleryReviewSchema,
} from '../validators/storeValidators.js';

const router = Router();

router.get('/', optionalAuth, listGalleryReviews);
router.post(
  '/',
  authenticate,
  requirePermission('reviews:moderate'),
  validate(createGalleryReviewSchema),
  createGalleryReview
);
router.put(
  '/:id',
  authenticate,
  requirePermission('reviews:moderate'),
  validate(updateGalleryReviewSchema),
  updateGalleryReview
);
router.delete('/:id', authenticate, requirePermission('reviews:moderate'), deleteReview);

export default router;
