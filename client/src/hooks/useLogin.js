import { useState, useContext } from "react";
import { AuthContext } from "../context/AuthContext";
import api from "../api";

export const useLogin = () => {
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const { dispatch } = useContext(AuthContext);

  const login = async (email, password) => {
    setIsLoading(true);
    setError(null);
    dispatch({ type: "LOGIN_START" });

    try {
      const res = await api.post("/api/auth/login", { email, password });
      const { user, token } = res.data;
      localStorage.setItem("user", JSON.stringify(user));
      localStorage.setItem("token", token);
      dispatch({ type: "LOGIN_SUCCESS", payload: { user, token } });
      setIsLoading(false);
    } catch (err) {
      const message =
        (err.response && err.response.data && (err.response.data.error || err.response.data)) ||
        "Unable to log in. Please try again.";
      const text = typeof message === "string" ? message : "Login failed";
      setIsLoading(false);
      setError(text);
      dispatch({ type: "LOGIN_FAILURE", payload: text });
    }
  };

  return { login, error, isLoading };
};