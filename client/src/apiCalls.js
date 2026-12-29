import api from "./api";

export const loginCall = async (userCredentials, dispatch) => {
  dispatch({ type: "LOGIN_START" });
  try {
    const res = await api.post("/api/auth/login", userCredentials);
    const { user, token } = res.data;
    localStorage.setItem("user", JSON.stringify(user));
    localStorage.setItem("token", token);
    dispatch({ type: "LOGIN_SUCCESS", payload: { user, token } });
  } catch (err) {
    const message =
      (err.response && err.response.data && (err.response.data.error || err.response.data)) ||
      "Unable to log in. Please try again.";
    dispatch({ type: "LOGIN_FAILURE", payload: typeof message === "string" ? message : "Login failed" });
  }
};