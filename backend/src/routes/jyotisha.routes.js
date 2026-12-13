import { Router } from 'express';
import { getJyotishaCountries, resolveJyotishaPlace, searchJyotishaPlaces } from '../controllers/jyotisha-location.controller.js';
import {
  getJyotishaAccess,
  getJyotishaSettings,
  postCalculateJyotisha,
} from '../controllers/jyotisha.controller.js';
import { optionalAuthenticate } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { jyotishaCalculateSchema } from '../validators/panchanga-jyotisha.validator.js';
import { jyotishaLocationResolveSchema, jyotishaLocationSearchSchema } from '../validators/jyotisha-location.validator.js';

const router = Router();
router.get('/locations/countries', getJyotishaCountries);
router.get('/locations/places', validateRequest(jyotishaLocationSearchSchema, 'query'), searchJyotishaPlaces);
router.post('/locations/resolve', validateRequest(jyotishaLocationResolveSchema), resolveJyotishaPlace);
router.get('/settings', getJyotishaSettings);
router.get('/access', optionalAuthenticate, getJyotishaAccess);
router.post('/calculate', optionalAuthenticate, validateRequest(jyotishaCalculateSchema), postCalculateJyotisha);
export default router;
