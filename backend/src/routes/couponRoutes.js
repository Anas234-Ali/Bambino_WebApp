import { Router } from 'express';
import { validateCoupon } from '../controllers/couponController.js';
import { optionalAuth } from '../middleware/authenticate.js';
import { couponLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import { couponValidateSchema } from '../validators/storeValidators.js';

const router = Router();

router.post('/validate', optionalAuth, couponLimiter, validate(couponValidateSchema), validateCoupon);

export default router;
