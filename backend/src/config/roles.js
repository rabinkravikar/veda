export const ROLES = Object.freeze({
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  CONTENT_EDITOR: 'content_editor',
  VEDIC_SCHOLAR: 'vedic_scholar',
  PANDIT: 'pandit',
  ASTROLOGER: 'astrologer',
  NUMEROLOGIST: 'numerologist',
  USER: 'user',
});

export const ALL_ROLES = Object.values(ROLES);

export const PRACTITIONER_ROLES = [
  ROLES.PANDIT,
  ROLES.ASTROLOGER,
  ROLES.NUMEROLOGIST,
];

export const EDITORIAL_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.ADMIN,
  ROLES.CONTENT_EDITOR,
  ROLES.VEDIC_SCHOLAR,
];

export const ADMIN_ROLES = [ROLES.SUPER_ADMIN, ROLES.ADMIN];

export const PUBLIC_REGISTERABLE_ROLES = [
  ROLES.USER,
  ROLES.PANDIT,
  ROLES.ASTROLOGER,
  ROLES.NUMEROLOGIST,
  ROLES.VEDIC_SCHOLAR,
];

export const ROLE_PERMISSIONS = {
  [ROLES.SUPER_ADMIN]: ['*'],
  [ROLES.ADMIN]: [
    'manage_users',
    'verify_practitioners',
    'publish_content',
    'manage_bookings',
    'manage_calendar',
    'view_analytics',
  ],
  [ROLES.CONTENT_EDITOR]: [
    'create_articles',
    'edit_articles',
    'manage_calendar',
    'create_pujas',
  ],
  [ROLES.VEDIC_SCHOLAR]: [
    'create_scriptures',
    'verify_shlokas',
    'create_mantras',
    'create_articles',
  ],
  [ROLES.PANDIT]: [
    'manage_own_profile',
    'manage_own_bookings',
    'chat_with_seekers',
  ],
  [ROLES.ASTROLOGER]: [
    'manage_own_profile',
    'manage_own_consultations',
    'chat_with_seekers',
  ],
  [ROLES.NUMEROLOGIST]: [
    'manage_own_profile',
    'manage_own_consultations',
    'chat_with_seekers',
  ],
  [ROLES.USER]: [
    'book_services',
    'bookmark_content',
    'write_reviews',
    'use_ai_assistant',
    'chat_with_practitioners',
  ],
};
