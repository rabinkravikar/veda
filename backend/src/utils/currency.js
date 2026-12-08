const knownCurrencies = new Set(
  typeof Intl.supportedValuesOf === 'function'
    ? Intl.supportedValuesOf('currency')
    : ['AED', 'USD', 'INR', 'NPR']
);

export const isSupportedCurrency = (value) =>
  typeof value === 'string' && knownCurrencies.has(value.trim().toUpperCase());
