const LOCAL_MEDIA_PATH = /^\/api\/v1\/media\/[0-9a-f-]{36}$/i;

export const isLocalProtectedMediaPath = (src) => typeof src === 'string' && LOCAL_MEDIA_PATH.test(src);

export const protectedMediaApiPath = (src) => typeof src === 'string'
  ? src.replace(/^\/api\/v1(?=\/media\/)/, '')
  : '';
