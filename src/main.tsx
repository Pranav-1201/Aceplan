import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { reportUncaught } from "./lib/reportError";
import "./index.css";

reportUncaught();
createRoot(document.getElementById("root")!).render(<App />);
