export const AUTH_ACCESS_TOKEN_KEY = 'vd_access_token';
export const AUTH_USER_KEY = 'vd_user';

export const readStoredAuthSnapshot = (storage) => {
  const token = storage.getItem(AUTH_ACCESS_TOKEN_KEY) || null;
  let user = null;
  if (token) {
    try {
      user = JSON.parse(storage.getItem(AUTH_USER_KEY) || 'null');
    } catch {
      user = null;
    }
  }
  return { token, user };
};

const snapshotsMatch = (left, right) => left.token === right.token
  && JSON.stringify(left.user) === JSON.stringify(right.user);

export const attachAuthStorageSync = ({ eventTarget, storage, dispatch, actionCreator }) => {
  if (!eventTarget?.addEventListener || !eventTarget?.removeEventListener || !storage || !dispatch || !actionCreator) {
    throw new TypeError('Auth storage synchronization requires an event target, storage, dispatch, and action creator.');
  }

  let previousSnapshot = readStoredAuthSnapshot(storage);
  let active = true;
  const onStorage = (event) => {
    if (!active || (event.storageArea && event.storageArea !== storage)) return;
    if (event.key !== null && event.key !== AUTH_ACCESS_TOKEN_KEY && event.key !== AUTH_USER_KEY) return;

    const nextSnapshot = readStoredAuthSnapshot(storage);
    if (snapshotsMatch(previousSnapshot, nextSnapshot)) return;
    previousSnapshot = nextSnapshot;
    dispatch(actionCreator(nextSnapshot));
  };

  eventTarget.addEventListener('storage', onStorage);
  return () => {
    active = false;
    eventTarget.removeEventListener('storage', onStorage);
  };
};
