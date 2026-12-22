import { Router } from 'express';
import {
  createAddress,
  deleteAddress,
  getProfile,
  listAddresses,
  listSessions,
  revokeSession,
  updateAddress,
  updateProfile,
} from '../controllers/userController.js';
import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import { addressSchema, updateProfileSchema } from '../validators/authValidators.js';

const router = Router();
router.use(authenticate);

router.get('/profile', getProfile);
router.put('/profile', validate(updateProfileSchema), updateProfile);
router.get('/addresses', listAddresses);
router.post('/addresses', validate(addressSchema), createAddress);
router.put('/addresses/:id', validate(addressSchema.partial()), updateAddress);
router.delete('/addresses/:id', deleteAddress);
router.get('/sessions', listSessions);
router.delete('/sessions/:family', revokeSession);

export default router;
