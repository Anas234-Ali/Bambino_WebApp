import { Router } from 'express';
import {
  createCategory,
  deleteCategory,
  getCategory,
  listCategories,
  updateCategory,
} from '../controllers/categoryController.js';
import { authenticate, optionalAuth } from '../middleware/authenticate.js';
import { requirePermission } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { categoryCreateSchema, categoryUpdateSchema } from '../validators/storeValidators.js';

const router = Router();

router.get('/', optionalAuth, listCategories);
router.get('/:id', getCategory);
router.post('/', authenticate, requirePermission('categories:write'), validate(categoryCreateSchema), createCategory);
router.put('/:id', authenticate, requirePermission('categories:write'), validate(categoryUpdateSchema), updateCategory);
router.delete('/:id', authenticate, requirePermission('categories:write'), deleteCategory);

export default router;
