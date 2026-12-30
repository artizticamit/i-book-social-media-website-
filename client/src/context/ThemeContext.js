import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { createTheme, ThemeProvider as MuiThemeProvider } from "@mui/material/styles";

const THEME_STORAGE_KEY = "ibook-theme";

const ThemeContext = createContext({
  mode: "light",
  isDark: false,
  toggleTheme: () => {},
  setMode: () => {},
});

const getInitialMode = () => {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") {
      return saved;
    }
    if (
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
    ) {
      return "dark";
    }
  } catch (err) {
    // Ignore storage access errors
  }
  return "light";
};

export function ThemeContextProvider({ children }) {
  const [mode, setModeState] = useState(getInitialMode);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", mode);
    document.documentElement.style.colorScheme = mode;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch (err) {
      // Ignore storage write errors
    }
  }, [mode]);

  const setMode = (nextMode) => {
    setModeState(nextMode === "dark" ? "dark" : "light");
  };

  const toggleTheme = () => {
    setModeState((prev) => (prev === "dark" ? "light" : "dark"));
  };

  const isDark = mode === "dark";

  const muiTheme = useMemo(
    () =>
      createTheme({
        palette: {
          mode,
          primary: {
            main: isDark ? "#ff6b35" : "#eb5119",
          },
          secondary: {
            main: isDark ? "#60a5fa" : "#2563eb",
          },
          background: {
            default: isDark ? "#0f1117" : "#f4f6f9",
            paper: isDark ? "#171b24" : "#ffffff",
          },
          text: {
            primary: isDark ? "#f1f5f9" : "#111827",
            secondary: isDark ? "#94a3b8" : "#4b5563",
          },
          divider: isDark ? "rgba(148, 163, 184, 0.16)" : "rgba(15, 23, 42, 0.1)",
        },
        shape: {
          borderRadius: 12,
        },
        typography: {
          fontFamily:
            "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Helvetica Neue', sans-serif",
        },
      }),
    [mode, isDark]
  );

  const value = useMemo(
    () => ({ mode, isDark, toggleTheme, setMode }),
    [mode, isDark]
  );

  return (
    <ThemeContext.Provider value={value}>
      <MuiThemeProvider theme={muiTheme}>{children}</MuiThemeProvider>
    </ThemeContext.Provider>
  );
}

export function useThemeMode() {
  return useContext(ThemeContext);
}
