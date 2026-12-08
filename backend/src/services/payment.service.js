import { ApiError } from '../utils/ApiError.js';

export const getPaymentAvailability = () => ({
  enabled: false,
  provider: null,
  status: 'not_configured',
  message:
    'No payment provider is configured. A gateway merchant account, server credentials, and verified webhooks are required.',
});

export const createDakshinaIntent = async () => {
  throw new ApiError(
    503,
    'Payment checkout is unavailable because no verified payment provider has been configured. No payment was collected.',
    [],
    'PAYMENTS_NOT_CONFIGURED'
  );
};
