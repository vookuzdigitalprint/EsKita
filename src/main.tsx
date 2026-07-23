import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { router } from "@/app/router";
import { useThemeStore, applyThemeMode } from "@/store/themeStore";
import "@/styles/global.css";

applyThemeMode(useThemeStore.getState().mode);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);
