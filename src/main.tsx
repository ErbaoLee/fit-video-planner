import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, NavLink, Route, Routes } from "react-router-dom";
import { CalendarDays, Dumbbell, House, Play, UploadCloud, UserRound } from "lucide-react";
import { HomePage } from "./pages/HomePage";
import { ImportPage } from "./pages/ImportPage";
import { PlanPage } from "./pages/PlanPage";
import { StartTrainingPage } from "./pages/StartTrainingPage";
import { DayPage } from "./pages/DayPage";
import { VideoPage } from "./pages/VideoPage";
import { ProfilePage } from "./pages/ProfilePage";
import "./styles/app.css";

function Shell() {
  return (
    <div className="app-shell">
      <header className="rail" aria-label="顶部操作栏">
        <NavLink to="/" className="brand-mark" end>
          <Dumbbell size={24} strokeWidth={2.4} />
          <span>FIT FORGE</span>
        </NavLink>
        <NavLink to="/train" className={({ isActive }) => `start-training-link ${isActive ? "active" : ""}`}>
          <span className="start-training-icon">
            <Play size={22} fill="currentColor" />
          </span>
          <span className="start-training-text">开始训练</span>
        </NavLink>
      </header>

      <main className="workspace">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/train" element={<StartTrainingPage />} />
          <Route path="/import" element={<ImportPage />} />
          <Route path="/plan" element={<PlanPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/plans/:planId/days/:dayIndex" element={<DayPage />} />
          <Route path="/videos/:videoId" element={<VideoPage />} />
        </Routes>
      </main>

      <nav className="bottom-nav" aria-label="底部导航">
        <NavLink to="/" end title="项目主页">
          <House size={18} />
          <span>项目主页</span>
        </NavLink>
        <NavLink to="/import" title="导入">
          <UploadCloud size={18} />
          <span>导入</span>
        </NavLink>
        <NavLink to="/plan" title="周计划">
          <CalendarDays size={18} />
          <span>周计划</span>
        </NavLink>
        <NavLink to="/profile" title="个人主页">
          <UserRound size={18} />
          <span>我的</span>
        </NavLink>
      </nav>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Shell />
    </BrowserRouter>
  </React.StrictMode>
);
