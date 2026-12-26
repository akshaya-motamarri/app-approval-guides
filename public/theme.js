// Runs before the page is drawn, so a saved choice never flashes the wrong colours.
try { const t = localStorage.getItem("theme"); if (t === "light" || t === "dark") document.documentElement.dataset.theme = t; } catch { /* storage off */ }
