import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";
import "./journal.css";
import "./experience.css";
import "./article.css";
import "lenis/dist/lenis.css";
import { prepareViewTransitions } from "./lib/viewTransitions";

prepareViewTransitions();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
