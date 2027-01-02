import React, { useContext, useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { AuthContext } from "../../context/AuthContext";
import { useThemeMode } from "../../context/ThemeContext";
import api from "../../api";
import "./googleSignInButton.css";

export default function GoogleSignInButton({ text = "continue_with" }) {
  const { dispatch } = useContext(AuthContext);
  const { isDark } = useThemeMode();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!process.env.REACT_APP_GOOGLE_CLIENT_ID) {
    return null;
  }

  const handleSuccess = async (credentialResponse) => {
    const credential = credentialResponse && credentialResponse.credential;
    if (!credential || busy) return;

    setBusy(true);
    setError("");
    dispatch({ type: "LOGIN_START" });

    try {
      const res = await api.post("/api/auth/google", { credential });
      const { user, token } = res.data;
      localStorage.setItem("user", JSON.stringify(user));
      localStorage.setItem("token", token);
      dispatch({ type: "LOGIN_SUCCESS", payload: { user, token } });
    } catch (err) {
      const message =
        (err.response && err.response.data && (err.response.data.error || err.response.data)) ||
        "Google Sign-In failed. Please try again.";
      const textMsg = typeof message === "string" ? message : "Google Sign-In failed";
      setError(textMsg);
      dispatch({ type: "LOGIN_FAILURE", payload: textMsg });
    } finally {
      setBusy(false);
    }
  };

  const handleError = () => {
    setError("Google Sign-In was cancelled or failed. Please try again.");
  };

  return (
    <div className="google-signin-section">
      <div className="google-signin-divider">
        <span>OR</span>
      </div>

      <div className={`google-signin-btn-wrap ${busy ? "is-busy" : ""}`}>
        <GoogleLogin
          onSuccess={handleSuccess}
          onError={handleError}
          text={text}
          theme={isDark ? "filled_black" : "outline"}
          size="large"
          shape="pill"
          width="320"
        />
      </div>

      {error && <div className="google-signin-error">{error}</div>}
    </div>
  );
}
