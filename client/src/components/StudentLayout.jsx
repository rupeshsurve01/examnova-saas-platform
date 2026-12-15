import Icon from "./Icon";
import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Logo from "./Logo";

function StudentLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isNavOpen, setIsNavOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="student-layout">
      <header className="student-navbar">
        <div className="student-navbar-brand">
          <Logo to="/dashboard" />
          <p className="student-navbar-subtitle">Student workspace</p>
        </div>

        <button
          type="button"
          className="student-mobile-menu-button"
          onClick={() => setIsNavOpen((current) => !current)}
          aria-label="Toggle student navigation"
          aria-expanded={isNavOpen}
          aria-controls="student-navigation"
        >
          <Icon name={isNavOpen ? "close" : "menu"} />
        </button>

        <nav
          id="student-navigation"
          className={`student-navbar-nav ${isNavOpen ? "student-navbar-nav-open" : ""}`}
        >
          <NavLink
            to="/dashboard"
            end
            onClick={() => setIsNavOpen(false)}
            className={({ isActive }) =>
              `student-nav-link${isActive ? " student-nav-link-active" : ""}`
            }
          >
            <Icon name="dashboard" size={18} /> Dashboard
          </NavLink>

          <NavLink
            to="/attempts"
            onClick={() => setIsNavOpen(false)}
            className={({ isActive }) =>
              `student-nav-link${isActive ? " student-nav-link-active" : ""}`
            }
          >
            <Icon name="history" size={18} /> My attempts
          </NavLink>
        </nav>

        <div className={`student-navbar-actions ${isNavOpen ? "student-navbar-actions-open" : ""}`}>
          <div className="student-navbar-user">
            <span className="avatar">{user?.name?.[0] || "S"}</span>
            <p className="student-navbar-name">
              {user?.name || "Student portal"}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="secondary-button sign-out"
          >
            <Icon name="logout" size={18} /> Sign out
          </button>
        </div>
      </header>

      <main className="student-content">
        <Outlet />
      </main>
    </div>
  );
}

export default StudentLayout;
