import { Link } from "react-router-dom";

function Logo({ to = "/", size = "medium", iconOnly = false }) {
  const imageSize = {
    small: 32,
    medium: 40,
    large: 48,
  }[size] ?? 40;

  return (
    <Link
      to={to}
      className={`brand brand-${size}${iconOnly ? " brand-icon-only" : ""}`}
    >
      <img
        src="/ExamNova-Logo.png"
        alt="ExamNova Logo"
        className="brand-mark"
        width={imageSize}
        height={imageSize}
      />
      {iconOnly ? null : <span>ExamNova</span>}
    </Link>
  );
}

export default Logo;
