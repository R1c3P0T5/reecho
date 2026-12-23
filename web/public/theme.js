// Runs before the first paint. The Content-Security-Policy rejects inline scripts.
let theme
try {
  theme = localStorage.getItem("theme")
} catch {
  // Browsers can block storage.
}
document.documentElement.dataset.theme =
  theme === "light" || theme === "dark" ? theme : "system"
