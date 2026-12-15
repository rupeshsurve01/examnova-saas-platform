import Icon from "./Icon";
import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Logo from "./Logo";

const navItems = [
  { to: "/teacher", label: "Dashboard", icon: "dashboard", end: true },
  { to: "/exams", label: "Create Exam", icon: "plus" },
  { to: "/add-questions", label: "Question Bank", icon: "bank" },
  { to: "/teacher/archived", label: "Archived Exams", icon: "archive" },
];

function TeacherLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate("/");
  };


  return (
    <div className="teacher-layout" onKeyDown={e => { if (e.key === "Escape") setIsSidebarOpen(false); }}>
      <header className="teacher-mobile-topbar">
        <div>
          <Logo to="/teacher" size="small" />
          <p className="teacher-sidebar-subtitle">Teacher workspace</p>
        </div>
        <button
          type="button"
          className="teacher-mobile-menu-button"
          onClick={() => setIsSidebarOpen((current) => !current)}
          aria-label="Toggle teacher navigation"
          aria-expanded={isSidebarOpen}
          aria-controls="teacher-navigation"
        >
          <Icon name={isSidebarOpen ? "close" : "menu"} />
        </button>
      </header>

      {isSidebarOpen ? (
        <button
          type="button"
          className="teacher-sidebar-backdrop"
          onClick={() => setIsSidebarOpen(false)}
          aria-label="Close menu backdrop"
        />
      ) : null}

      <aside
        id="teacher-navigation"
        className={`teacher-sidebar ${isSidebarOpen ? "teacher-sidebar-open" : ""}`}
      >
        <div className="teacher-sidebar-header">
          <Logo to="/teacher" />
          <button className="drawer-close" aria-label="Close navigation" onClick={() => setIsSidebarOpen(false)}><Icon name="close" /></button>
          <p className="teacher-sidebar-subtitle">Teacher workspace</p>
        </div>

        <nav className="teacher-sidebar-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setIsSidebarOpen(false)}
              className={({ isActive }) =>
                `teacher-nav-link${isActive ? " teacher-nav-link-active" : ""}`
              }
            >
              <Icon name={item.icon} /> {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="teacher-sidebar-footer">
          <div className="teacher-sidebar-profile">
            <span className="avatar">{user?.name?.[0] || "T"}</span>
            <div>
              <p className="teacher-sidebar-name">{user?.name || "Teacher"}</p>
              <p className="teacher-sidebar-role">{user?.role === "org_admin" ? "Administrator" : "Teacher"}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="secondary-button sign-out"
          >
            <Icon name="logout" size={18} /> Sign out
          </button>
        </div>
      </aside>

      <main className="teacher-content">
        <Outlet />
      </main>
    </div>
  );
}

export default TeacherLayout;
