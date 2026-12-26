// Runtime API address is a public deployment setting, not a credential.
const base = import.meta.env.VITE_API_URL || "http://localhost:8080";
window.HUNTBOARD_API_URL = base;
const script = document.createElement("script");
script.src = "/app.js";
script.defer = true;
document.head.appendChild(script);
