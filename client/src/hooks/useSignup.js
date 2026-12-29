import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";

export const useSignup = () => {
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const signup = async (email, password, username) => {
    setIsLoading(true);
    setError(null);
    try {
      await api.post("/api/auth/register", {
        email,
        username,
        password,
      });
      setIsLoading(false);
      navigate("/login");
    } catch (err) {
      const message =
        (err.response && err.response.data && (err.response.data.error || err.response.data)) ||
        "Unable to sign up. Please try again.";
      setError(typeof message === "string" ? message : "Sign up failed");
      setIsLoading(false);
    }
  };

  return { signup, error, isLoading };
};