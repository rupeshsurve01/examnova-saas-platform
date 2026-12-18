import { useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import Logo from "../components/Logo";
import Icon from "../components/Icon";
import "./auth.css";

function AccountHelp() {
  const dialog = useRef(null);
  return (
    <>
      <button className="auth-help" onClick={() => dialog.current.showModal()}>
        <Icon name="help" size={16} /> Sign-in help
      </button>
      <dialog ref={dialog} className="publish-review account-help" aria-labelledby="help-title">
        <h2 className="section-title" id="help-title">Account help</h2>
        <h3>Which account should I use?</h3>
        <p>Students and teachers sign in here with the email and password they registered with.</p>
        <h3>Have a workspace code?</h3>
        <p>Sign in or create a student account, then enter the code on your dashboard to join your teacher’s workspace.</p>
        <h3>Can’t sign in?</h3>
        <p>Check your email address and Caps Lock. If you still need help, contact your institution’s administrator.</p>
        <button className="primary-button w-full" onClick={() => dialog.current.close()}>Close</button>
      </dialog>
    </>
  );
}

export default function AuthPage({ register = false }) {
  const { login, isAuthenticated, user } = useAuth();
  const [caps, setCaps] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [savedEmail] = useState(() => {
    try {
      return register ? "" : localStorage.getItem("examnova-email") || "";
    } catch {
      return "";
    }
  });

  if (isAuthenticated) {
    return <Navigate to={user.role === "student" ? "/dashboard" : "/teacher"} replace />;
  }

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    const { remember, ...body } = Object.fromEntries(new FormData(event.currentTarget));
    setError("");
    setPending(true);
    try {
      const { data } = await API.post(register ? "/auth/register" : "/auth/login", body);
      if (!register) {
        if (remember) localStorage.setItem("examnova-email", body.email);
        else localStorage.removeItem("examnova-email");
      }
      login({ user: data.user, token: data.token });
    } catch (err) {
      setError(err.response?.data?.message || "Unable to connect. Please try again.");
      setPending(false);
    }
  }

  return (
    <main className={`auth-layout${register ? " registering" : ""}`}>

      <section className="auth-pane">
        <Logo size="large" />
        <div className="auth-content">
          <h1>{register ? "Create your account" : "Welcome back"}</h1>
          <p>{register ? "Choose how you’ll use ExamNova." : "Sign in to your ExamNova account."}</p>
          <form onSubmit={submit} onChange={() => setError("")}>
            {register && (
              <>
                <fieldset className="role-options">
                  <legend>Account type</legend>
                  {["student", "teacher"].map(role => (
                    <label key={role}>
                      <input type="radio" name="role" defaultChecked={role === "student"} value={role} />
                      <Icon name={role} />{role}
                    </label>
                  ))}
                </fieldset>
                <div>
                  <label htmlFor="name">Full name</label>
                  <div className="auth-field">
                    <input id="name" name="name" autoComplete="name" required placeholder="Enter your full name" />
                  </div>
                </div>
              </>
            )}
            <div>
              <label htmlFor="email">Email address</label>
              <div className="auth-field">
                <input id="email" name="email" type="email" autoComplete="email" required
                  defaultValue={savedEmail} placeholder="name@example.com" />
              </div>
            </div>
            <div>
              <label htmlFor="password">Password</label>
              <div className="auth-field">
                <input id="password" name="password" required type={visible ? "text" : "password"}
                  onKeyUp={e => setCaps(e.getModifierState("CapsLock"))} onBlur={() => setCaps(false)}
                  autoComplete={register ? "new-password" : "current-password"}
                  placeholder={register ? "Create a password" : "Enter your password"} />
                <button type="button" aria-label={visible ? "Hide password" : "Show password"}
                  onClick={() => setVisible(!visible)}>
                  <Icon name={visible ? "hidden" : "eye"} />
                </button>
              </div>
              {caps && <small role="status">Caps Lock is on</small>}
            </div>
            {!register && <label className="remember-email">
              <input name="remember" type="checkbox" defaultChecked={!!savedEmail} />Remember my email
            </label>}
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button className="primary-button" type="submit" disabled={pending}>
              {pending ? register ? "Creating account…" : "Signing in…" : register ? "Create account" : "Sign in"}
              <Icon name="arrow" />
            </button>
          </form>
          <div className="auth-switch">
            {register ? "Already have an account? " : "Don’t have an account? "}
            <Link to={register ? "/" : "/register"}>{register ? "Sign in" : "Create an account"}</Link>
          </div>
        </div>
        <footer><span>© {new Date().getFullYear()} ExamNova</span><AccountHelp /></footer>
      </section>
      <div className="reading-room" aria-hidden="true" />
    </main>
  );
}
