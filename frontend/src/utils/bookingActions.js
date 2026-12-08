export const getPujaBookingActions = (booking) => {
  if (booking?.status === 'requested') {
    return [
      ...(booking.paymentStatus === 'paid' ? ['confirmed'] : []),
      'cancelled',
    ];
  }
  if (booking?.status === 'confirmed') return ['in_progress', 'cancelled'];
  if (booking?.status === 'in_progress') return ['completed', 'cancelled'];
  return [];
};
