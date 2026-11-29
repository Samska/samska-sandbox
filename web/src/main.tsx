import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { AuthProvider } from "./auth/AuthContext";
import { initLanguage } from "./i18n/i18n";
import InstallBanner from "./pwa/InstallBanner";
import { registerServiceWorker } from "./pwa/registerServiceWorker";
import "./index.css";

initLanguage();
registerServiceWorker();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthProvider>
      <InstallBanner />
      <App />
    </AuthProvider>
  </StrictMode>,
);
