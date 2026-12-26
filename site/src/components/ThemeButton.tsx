import { useState } from "react";

type Theme = "dark" | "light";

/** The first theme is set by the script in index.html. */
export function ThemeButton() {
  const [theme, setTheme] = useState<Theme>(document.documentElement.dataset.theme === "light" ? "light" : "dark");
  const next: Theme = theme === "dark" ? "light" : "dark";

  const change = () => {
    document.documentElement.dataset.theme = next;
    setTheme(next);
    try {
      localStorage.setItem("theme", next);
    } catch {
      // Storage can be blocked. The theme then lasts until the page is closed.
    }
  };

  return (
    <button type="button" className="icon-button" aria-label={`Switch to the ${next} theme`} onClick={change}>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        {theme === "dark" ? (
          <path d="M13.5 9.8A6 6 0 0 1 6.2 2.5a6 6 0 1 0 7.3 7.3z" />
        ) : (
          <>
            <circle cx="8" cy="8" r="3" />
            <path d="M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.4 1.4M11.6 11.6 13 13M13 3l-1.4 1.4M4.4 11.6 3 13" />
          </>
        )}
      </svg>
    </button>
  );
}
