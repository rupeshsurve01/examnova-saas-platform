import { Link } from "react-router-dom";

function Logo({ to = "/", size = "medium", iconOnly = false }) {
  return (
    <Link to={to} className={`brand brand-${size}`} aria-label="ExamNova">
      <img src="/mark.svg" alt="" className="brand-mark" width="40" height="40" />
      {!iconOnly && <span>ExamNova</span>}
    </Link>
  );
}

export default Logo;
