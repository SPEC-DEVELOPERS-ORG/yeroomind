import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  ThemeContext,
  type ResolvedTheme,
  type ThemePreference,
} from "./themeContext";

const THEME_STORAGE_KEY = "yeroomind-theme";

function readPreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") {
      return stored;
    }
  } catch {
    // Use the default light theme when browser storage is unavailable.
  }
  return "light";
}

function getSystemTheme(): ResolvedTheme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function resolveTheme(preference: ThemePreference): ResolvedTheme {
  return preference === "system" ? getSystemTheme() : preference;
}

function applyTheme(theme: ResolvedTheme, animate = false): void {
  const root = document.documentElement;
  if (animate) {
    root.dataset.themeTransition = "true";
    window.setTimeout(() => {
      delete root.dataset.themeTransition;
    }, 220);
  }
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(readPreference);
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveTheme(readPreference()),
  );

  const setPreference = useCallback((nextPreference: ThemePreference) => {
    setPreferenceState(nextPreference);
    const nextTheme = resolveTheme(nextPreference);
    applyTheme(nextTheme, true);
    setResolvedTheme(nextTheme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextPreference);
    } catch {
      // The selected theme remains active for this page even without storage.
    }
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleSystemChange = () => {
      if (preference !== "system") return;
      const nextTheme = media.matches ? "dark" : "light";
      applyTheme(nextTheme, true);
      setResolvedTheme(nextTheme);
    };

    applyTheme(resolveTheme(preference));
    if (preference === "system") {
      media.addEventListener("change", handleSystemChange);
      return () => media.removeEventListener("change", handleSystemChange);
    }
    return undefined;
  }, [preference]);

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
      const nextPreference = readPreference();
      const nextTheme = resolveTheme(nextPreference);
      setPreferenceState(nextPreference);
      setResolvedTheme(nextTheme);
      applyTheme(nextTheme, true);
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  const value = useMemo(
    () => ({ preference, resolvedTheme, setPreference }),
    [preference, resolvedTheme, setPreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
