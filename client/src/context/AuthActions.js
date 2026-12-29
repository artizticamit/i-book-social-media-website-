export const LoginStart = () => ({
  type: "LOGIN_START",
});

export const LoginSuccess = (user, token) => ({
  type: "LOGIN_SUCCESS",
  payload: { user, token },
});

export const LoginFailure = (error) => ({
  type: "LOGIN_FAILURE",
  payload: error,
});

export const IncrementFollowing = () => ({
  type: "INCREMENT_FOLLOWING",
});

export const DecrementFollowing = () => ({
  type: "DECREMENT_FOLLOWING",
});

export const JoinGroup = (groupId) => ({
  type: "JOIN_GROUP",
  payload: groupId,
});

export const LeaveGroup = (groupId) => ({
  type: "LEAVE_GROUP",
  payload: groupId,
});