export const safeMediaReference = (value) => {
  const candidate = typeof value === 'string' ? value.trim() : '';
  if (!candidate || candidate.length > 2000 || /[\u0000-\u001f\u007f\\]/.test(candidate)) return '';
  if (candidate.startsWith('/') && !candidate.startsWith('//')) return candidate;

  try {
    const url = new URL(candidate);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
};
