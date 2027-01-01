import React, { Suspense, lazy, useState } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./index.css";
import "./campus3d.css";
const Campus3D = lazy(() => import("./Campus3D.jsx"));

function Root() {
  const [tab, setTab] = useState("3d");
  const label = tab === "3d" ? "on" : "";
  return (
    <>
      <nav className="tabs">
        <button className={label} onClick={() => setTab("3d")}>3D campus</button>
        <button className={tab === "map" ? "on" : ""} onClick={() => setTab("map")}>Street map and admin</button>
      </nav>
      {tab === "3d" ? <Suspense fallback={<p>Loading 3D campus…</p>}><Campus3D /></Suspense> : <App />}
    </>
  );
}
createRoot(document.getElementById("root")).render(<Root />);
