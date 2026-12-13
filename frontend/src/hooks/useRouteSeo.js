import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from '../i18n/index.js';
import { applySeoMetadata, getStaticPageSeo } from '../utils/seo.js';

export default function useRouteSeo() {
  const location = useLocation();
  const { language } = useTranslation();

  useEffect(() => {
    const metadata = getStaticPageSeo(location.pathname, language);
    return applySeoMetadata(metadata);
  }, [location.pathname, language]);
}
