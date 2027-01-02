import React, { useContext, useState } from "react";
import Avatar from "@mui/material/Avatar";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import FormControlLabel from "@mui/material/FormControlLabel";
import Checkbox from "@mui/material/Checkbox";
import Link from "@mui/material/Link";
import Grid from "@mui/material/Grid";
import Box from "@mui/material/Box";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import { LightMode, DarkMode } from "@mui/icons-material";
import Typography from "@mui/material/Typography";
import CircularProgress from "@mui/material/CircularProgress";
import { Link as RouterLink } from "react-router-dom";
import { loginCall } from "../../apiCalls";
import { AuthContext } from "../../context/AuthContext";
import { useThemeMode } from "../../context/ThemeContext";
import GoogleSignInButton from "../../components/googleSignIn/GoogleSignInButton";
import "./Login.css";

function Copyright(props) {
  return (
    <Typography
      variant="body2"
      color="text.secondary"
      align="center"
      {...props}
    >
      {"Copyright © "}
      <Link color="inherit" href="https://github.com/artizticamit/">
        Github
      </Link>{" "}
      {new Date().getFullYear()}
      {"."}
    </Typography>
  );
}

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { isFetching, error, dispatch } = useContext(AuthContext);
  const { isDark, toggleTheme } = useThemeMode();

  const handleSubmit = (event) => {
    event.preventDefault();
    loginCall({ email, password }, dispatch);
  };

  return (
    <main className="login-container">
      <button
        type="button"
        className="auth-theme-toggle"
        onClick={toggleTheme}
        aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      >
        {isDark ? <LightMode fontSize="small" /> : <DarkMode fontSize="small" />}
      </button>

      <div className="login-wrapper">
        <div className="login-left">
          <h2 className="login-heading">
            Welcome to <span>i-Book</span>
          </h2>
          <img
            src="/assets/login-hero.png"
            alt="Login Hero"
            className="login-hero-image"
          />
        </div>

        <div className="login-right">
          <Box className="login-box">
            <Avatar className="login-avatar">
              <LockOutlinedIcon />
            </Avatar>
            <Typography component="h1" variant="h5" sx={{ fontWeight: 700 }}>
              Sign In
            </Typography>
            <Box
              component="form"
              noValidate
              onSubmit={handleSubmit}
              className="login-form"
            >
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
                name="password"
                label="Password"
                type="password"
                id="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <FormControlLabel
                control={<Checkbox value="remember" color="primary" />}
                label="Remember me"
              />
              <Button
                type="submit"
                fullWidth
                variant="contained"
                disabled={isFetching}
                className="login-button"
              >
                {isFetching ? (
                  <CircularProgress color="inherit" size="24px" />
                ) : (
                  "Sign In"
                )}
              </Button>
              {error && <div className="error">{error}</div>}
              <GoogleSignInButton text="signin_with" />
              <Grid container sx={{ mt: 2 }}>
                <Grid item>
                  <Link component={RouterLink} to="/signup" variant="body2">
                    {"Don't have an account? Sign Up"}
                  </Link>
                </Grid>
              </Grid>
            </Box>
          </Box>
          <Copyright sx={{ mt: 4 }} />
        </div>
      </div>
    </main>
  );
}
