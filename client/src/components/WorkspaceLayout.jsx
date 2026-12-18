import { useEffect, useRef } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Logo from "./Logo";
import Icon from "./Icon";

const teaching = [
  ["/teacher", "Exams", "exam"],
  ["/add-questions", "Questions", "bank"],
  ["/teacher/archived", "Archive", "archive"],
];
const learning = [
  ["/dashboard", "My exams", "exam"],
  ["/attempts", "Attempts", "history"],
];

export default function WorkspaceLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const menu = useRef(null);
  const student = user.role === "student";
  const items = student ? learning : teaching;
  const role = student ? "Student" : user.role === "teacher" ? "Teacher" : "Administrator";
  const initials = (user.name || role).trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("");

  useEffect(() => {
    window.scrollTo(0, 0);
    const panel = menu.current;
    panel.open = false;
    function close(event) {
      if (!panel.contains(event.target)) panel.open = false;
    }
    document.addEventListener("pointerdown", close);
    document.addEventListener("focusin", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("focusin", close);
    };
  }, [pathname]);

  return (
    <>
      <a href="#content" className="skip">Skip to content</a>
      <header className="site-header no-print">
        <div className="frame site-bar">
          <Logo to={items[0][0]} />
          <nav aria-label="Workspace">
            {items.map(([to, label, icon]) => (
              <NavLink key={to} to={to} end><Icon name={icon} size={17} />{label}</NavLink>
            ))}
          </nav>
          <details ref={menu} className="account" onKeyDown={event => {
            if (event.key === "Escape") {
              menu.current.open = false;
              menu.current.querySelector("summary").focus();
            }
          }}>
            <summary aria-label="Account menu">
              <span className="initials">{initials}</span>
              <span className="identity"><b>{user.name}</b><small>{role}</small></span>
              <Icon name="down" size={16} />
            </summary>
            <div className="account-panel">
              <b>{user.name}</b><span>{user.email || role}</span>
              <button onClick={() => { logout(); navigate("/", { replace: true }); }}>
                <Icon name="logout" size={17} /> Sign out
              </button>
            </div>
          </details>
        </div>
      </header>
      <main id="content" tabIndex={-1} className="frame workspace">
        <Outlet />
      </main>
      <footer className="frame site-footer no-print">
        <Link to={items[0][0]}>ExamNova</Link>
        <span>{role} workspace</span>
      </footer>
    </>
  );
}
