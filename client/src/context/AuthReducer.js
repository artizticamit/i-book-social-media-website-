const AuthReducer = (state, action) => {
  switch (action.type) {
    case "LOGIN_START":
      return {
        user: null,
        token: null,
        isFetching: true,
        error: null,
      };

    case "LOGIN_SUCCESS":
      return {
        user: action.payload.user,
        token: action.payload.token,
        isFetching: false,
        error: null,
      };

    case "UPDATE_USER":
      return {
        ...state,
        user: action.payload,
      };

    case "LOGIN_FAILURE":
      return {
        user: null,
        token: null,
        isFetching: false,
        error: action.payload,
      };

    case "LOGOUT":
      return {
        user: null,
        token: null,
        isFetching: false,
        error: null,
      };

    case "INCREMENT_FOLLOWING":
      if (!state.user) return state;
      return {
        ...state,
        user: {
          ...state.user,
          followingCount: (state.user.followingCount || 0) + 1,
        },
      };

    case "DECREMENT_FOLLOWING":
      if (!state.user) return state;
      return {
        ...state,
        user: {
          ...state.user,
          followingCount: Math.max(0, (state.user.followingCount || 0) - 1),
        },
      };

    case "JOIN_GROUP":
      if (!state.user) return state;
      return {
        ...state,
        user: {
          ...state.user,
          groups: Array.from(new Set([...(state.user.groups || []), action.payload])),
        },
      };

    case "LEAVE_GROUP":
      if (!state.user) return state;
      return {
        ...state,
        user: {
          ...state.user,
          groups: (state.user.groups || []).filter((id) => id !== action.payload),
        },
      };

    default:
      return state;
  }
};

export default AuthReducer;