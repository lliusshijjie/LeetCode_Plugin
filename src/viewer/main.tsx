import React from "react";
import { createRoot } from "react-dom/client";
import { ViewerApp } from "./ViewerApp";
import "./styles.css";

createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <ViewerApp />
  </React.StrictMode>
);
