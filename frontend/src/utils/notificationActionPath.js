const INTERNAL_ORIGIN = 'https://veda-dharma.invalid';

export const safeDashboardActionPath = (value) => {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\') || /[\u0000-\u001f\u007f]/.test(value)) {
    return '';
  }

  try {
    const parsed = new URL(value, INTERNAL_ORIGIN);
    if (parsed.origin !== INTERNAL_ORIGIN) return '';
    if (parsed.pathname !== '/dashboard' && !parsed.pathname.startsWith('/dashboard/')) return '';
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return '';
  }
};
