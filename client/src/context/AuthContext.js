import { createContext, useReducer, useEffect } from "react";
import AuthReducer from "./AuthReducer";
import api from "../api";

const INITIAL_STATE = {
  user: null,
  token: null,
  isFetching: false,
  error: null,
};

const initAuthState = () => {
  try {
    const storedUser = localStorage.getItem("user");
    const storedToken = localStorage.getItem("token");
    if (storedUser && storedToken) {
      const parsedUser = JSON.parse(storedUser);
      if (parsedUser && parsedUser._id) {
        return {
          user: parsedUser,
          token: storedToken,
          isFetching: false,
          error: null,
        };
      }
    }
  } catch (err) {
    localStorage.removeItem("user");
    localStorage.removeItem("token");
  }
  return INITIAL_STATE;
};

export const AuthContext = createContext(INITIAL_STATE);

export const AuthContextProvider = ({ children }) => {
  const [state, dispatch] = useReducer(AuthReducer, INITIAL_STATE, initAuthState);

  // Persist user & token changes to localStorage
  useEffect(() => {
    if (state.user && state.token) {
      localStorage.setItem("user", JSON.stringify(state.user));
      localStorage.setItem("token", state.token);
    } else if (!state.isFetching) {
      localStorage.removeItem("user");
      localStorage.removeItem("token");
    }
  }, [state.user, state.token, state.isFetching]);

  // Verify stored token on startup and refresh current user
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    let cancelled = false;
    api
      .get("/api/auth/me")
      .then((res) => {
        if (!cancelled && res.data) {
          dispatch({ type: "UPDATE_USER", payload: res.data });
        }
      })
      .catch((err) => {
        if (!cancelled && err.response && err.response.status === 401) {
          dispatch({ type: "LOGOUT" });
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user: state.user,
        token: state.token,
        isFetching: state.isFetching,
        error: state.error,
        dispatch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};