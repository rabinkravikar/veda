import { useEffect, useState } from 'react';
import { apiClient } from '../services/api.js';
import { DEFAULT_NAVIGATION_STRUCTURE, normalizeNavigationStructure } from '../utils/navigationStructure.js';

export function usePublicNavigationStructure() {
  const [structure, setStructure] = useState(() => ({ ...normalizeNavigationStructure(DEFAULT_NAVIGATION_STRUCTURE), websitePages: [] }));

  useEffect(() => {
    let active = true;
    apiClient.get('/navigation/config')
      .then((response) => {
        if (active) setStructure({
          ...normalizeNavigationStructure(response.data?.structure),
          websitePages: Array.isArray(response.data?.websitePages) ? response.data.websitePages : [],
        });
      })
      .catch(() => {
        // Keep the current code-defined order when the public config is unavailable.
      });
    return () => { active = false; };
  }, []);

  return structure;
}
