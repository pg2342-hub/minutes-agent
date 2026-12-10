import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Home, Workspace } from "./App";
import "./styles.css";

const Page = location.pathname.startsWith("/app") ? Workspace : Home;
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Page />
  </StrictMode>,
);
