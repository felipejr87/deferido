import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { FeatureProvider } from "./context/FeatureContext.jsx";
import { AppProvider } from "./context/AppContext.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { ToastProvider } from "./context/ToastContext.jsx";
import "@fontsource-variable/inter";
import "./styles/global.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <FeatureProvider>
      <AppProvider>
        <AuthProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </AuthProvider>
      </AppProvider>
    </FeatureProvider>
  </StrictMode>,
);

// Só registra o service worker em produção — em dev ele conflita com o HMR do Vite.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js"));
}
