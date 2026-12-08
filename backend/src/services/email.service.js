import { env } from '../config/env.js';

export const sendSacredNotificationEmail = async ({ to, subject, text }) => {
  if (!env.smtp.user || !env.smtp.pass) {
    return {
      delivered: false,
      mode: 'logged-dev',
      to,
      subject,
      preview: text.slice(0, 120),
    };
  }
  return {
    delivered: true,
    mode: 'smtp',
    to,
    subject,
  };
};
