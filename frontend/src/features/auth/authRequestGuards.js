export const isCurrentUserFetchRequest = (state, requestId) => state.currentUserRequestId === requestId
  && state.currentUserRequestToken === state.token;
