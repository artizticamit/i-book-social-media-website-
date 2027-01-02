import React from "react";
import ReactDOM from "react-dom";
import { GoogleOAuthProvider } from "@react-oauth/google";
import "./index.css";
import App from "./App.jsx";
import { AuthContextProvider } from "./context/AuthContext.js";
import { ThemeContextProvider } from "./context/ThemeContext.js";
import { SocketContextProvider } from "./context/SocketContext.js";

const googleClientId = process.env.REACT_APP_GOOGLE_CLIENT_ID || "";

ReactDOM.render(
  <React.StrictMode>
    <GoogleOAuthProvider clientId={googleClientId}>
      <ThemeContextProvider>
        <AuthContextProvider>
          <SocketContextProvider>
            <App />
          </SocketContextProvider>
        </AuthContextProvider>
      </ThemeContextProvider>
    </GoogleOAuthProvider>
  </React.StrictMode>,
  document.getElementById("root")
);
