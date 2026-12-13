import {
  COUNTRY_LIST_VERSION,
  GEONAMES_ATTRIBUTION,
  geonamesLocationProvider,
  listIsoCountries,
} from '../services/jyotisha-location.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getJyotishaCountries = asyncHandler(async (_req, res) => {
  return res.json(new ApiResponse(200, {
    items: listIsoCountries(),
    countryListVersion: COUNTRY_LIST_VERSION,
    countrySource: 'ISO 3166-1 alpha-2 country list from i18n-iso-countries (MIT).',
    placeLookup: geonamesLocationProvider.getStatus(),
  }));
});

export const searchJyotishaPlaces = asyncHandler(async (req, res) => {
  const result = await geonamesLocationProvider.searchPlaces(req.query.countryCode, req.query.query);
  return res.json(new ApiResponse(200, {
    ...result,
    provider: GEONAMES_ATTRIBUTION.provider,
    attribution: GEONAMES_ATTRIBUTION,
  }));
});

export const resolveJyotishaPlace = asyncHandler(async (req, res) => {
  const result = await geonamesLocationProvider.resolvePlaceToken(req.body.selectionToken);
  return res.json(new ApiResponse(200, {
    ...result,
    provider: GEONAMES_ATTRIBUTION.provider,
    attribution: GEONAMES_ATTRIBUTION,
  }));
});
