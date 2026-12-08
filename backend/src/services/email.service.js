export const getEmailAvailability = () => ({
  enabled: false,
  status: 'not_configured',
  message: 'Email delivery is unavailable until an SMTP provider and verified sender are configured.',
});

export const sendSacredNotificationEmail = async () => ({
  delivered: false,
  status: 'not_configured',
  message: 'No email was sent. Configure a real mail transport before enabling notifications.',
});
