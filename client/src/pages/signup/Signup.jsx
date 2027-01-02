import React, { useState } from "react";
import Avatar from "@mui/material/Avatar";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Link from "@mui/material/Link";
import Grid from "@mui/material/Grid";
import Box from "@mui/material/Box";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import { LightMode, DarkMode } from "@mui/icons-material";
import Typography from "@mui/material/Typography";
import CircularProgress from "@mui/material/CircularProgress";
import { Link as RouterLink } from "react-router-dom";
import { useSignup } from "../../hooks/useSignup";
import { useThemeMode } from "../../context/ThemeContext";
import GoogleSignInButton from "../../components/googleSignIn/GoogleSignInButton";
import "./Signup.css";

function Copyright() {
  return (
    <Typography variant="body2" color="text.secondary" align="center" sx={{ mt: 4 }}>
      {"Copyright © "}
      <Link color="inherit" href="https://github.com/artizticamit/">
        Github
      </Link>{" "}
      {new Date().getFullYear()}
      {"."}
    </Typography>
  );
}

export default function SignUp() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const { signup, error, isLoading } = useSignup();
  const { isDark, toggleTheme } = useThemeMode();

  const handleSubmit = async (event) => {
    event.preventDefault();
    signup(email, password, username);
  };

  return (
    <main className="signup-container">
      <button
        type="button"
        className="auth-theme-toggle"
        onClick={toggleTheme}
        aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      >
        {isDark ? <LightMode fontSize="small" /> : <DarkMode fontSize="small" />}
      </button>

      <div className="signup-wrapper">
        <div className="signup-left">
          <h2 className="signup-heading">
            Welcome to <span>i-Book</span>
          </h2>
          <img
            src="/assets/login-hero.png"
            alt="SignUp Hero"
            className="signup-hero-image"
          />
        </div>

        <div className="signup-right">
          <Box className="signup-box">
            <Avatar className="signup-avatar">
              <LockOutlinedIcon />
            </Avatar>
            <Typography component="h1" variant="h5" sx={{ fontWeight: 700 }}>
              Sign Up
            </Typography>
            <form noValidate className="signup-form" onSubmit={handleSubmit}>
              <TextField
                margin="normal"
                required
                fullWidth
                id="email"
                label="Email Address"
                name="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoFocus
              />
              <TextField
                margin="normal"
                required
                fullWidth
                id="username"
                label="Username"
                name="username"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
              <TextField
                margin="normal"
                required
                fullWidth
                name="password"
                label="Password"
                type="password"
                id="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Button
                type="submit"
                fullWidth
                variant="contained"
                className="signup-button"
                disabled={isLoading}
              >
                {isLoading ? (
                  <CircularProgress color="inherit" size="24px" />
                ) : (
                  "Sign Up"
                )}
              </Button>
              {error && <div className="error-message">{error}</div>}
              <GoogleSignInButton text="signup_with" />
              <Grid container sx={{ mt: 2 }}>
                <Grid item>
                  <Link component={RouterLink} to="/login" variant="body2">
                    {"Already have an account? Login"}
                  </Link>
                </Grid>
              </Grid>
            </form>
          </Box>
          <Copyright />
        </div>
      </div>
    </main>
  );
}
