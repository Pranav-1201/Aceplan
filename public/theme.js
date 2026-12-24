// Runs before the page is drawn, so that a visitor who chose the light theme does not see the dark one
// first. next-themes takes over once the app has started. A file of its own, because the security policy
// allows no scripts inside the page.
try {
  if (localStorage.getItem("theme") === "light") document.documentElement.className = "light";
} catch {
  // Storage is switched off: the page keeps its default theme.
}
