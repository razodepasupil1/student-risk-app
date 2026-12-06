import { useEffect, useState } from "react";
import { Link, NavLink, Route, Routes } from "react-router-dom";
import Disclaimer from "./components/Disclaimer";
import Predict from "./pages/Predict";
import History from "./pages/History";
import About from "./pages/About";

export default function App() {
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem("student-risk-theme");
    return saved === "dark" ? "dark" : "light";
  });

  useEffect(() => {
    localStorage.setItem("student-risk-theme", theme);
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return (
    <div className="app-shell" data-theme={theme}>
      <header className="topbar">
        <div className="wrap topbar-in">
          <Link className="brand" to="/" aria-label="Student Risk home">
            <span className="brand-mark" aria-hidden="true">S</span>
            <span>Student Risk</span>
          </Link>
          <div className="header-actions">
            <nav aria-label="Main navigation">
              <NavLink to="/" end>Predict</NavLink>
              <NavLink to="/history">History</NavLink>
              <NavLink to="/about">Model</NavLink>
            </nav>
            <button
              type="button"
              className="ghost theme-toggle"
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
              aria-pressed={theme === "dark"}
              onClick={() => setTheme((current) => current === "light" ? "dark" : "light")}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                {theme === "light"
                  ? <path d="M20.2 15.4A8.5 8.5 0 0 1 8.6 3.8 8.6 8.6 0 1 0 20.2 15.4Z" />
                  : <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></>}
              </svg>
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <Disclaimer />
        <Routes>
          <Route path="/" element={<Predict />} />
          <Route path="/history" element={<History />} />
          <Route path="/about" element={<About />} />
          <Route path="*" element={<p className="card">Page not found.</p>} />
        </Routes>
      </main>
      <footer className="wrap foot">
        Synthetic data · educational use only · no student names or IDs are collected or stored.
      </footer>
    </div>
  );
}
