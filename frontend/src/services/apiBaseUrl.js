export const resolveApiBaseUrl = (configuredValue) => {
  const normalized = typeof configuredValue === 'string' ? configuredValue.trim() : '';
  return normalized || '/api/v1';
};
