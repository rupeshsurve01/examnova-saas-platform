import { useEffect, useId, useRef, useState } from "react";
import Icon from "./Icon";

export function Search({ value, onChange, label = "Search by title or code" }) {
  return (
    <label className="search">
      <Icon name="search" size={17} />
      <input type="search" placeholder={label} aria-label={label} value={value}
        onChange={event => onChange(event.target.value)} />
    </label>
  );
}

export function Tabs({ options, value, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="tabs">
      {options.map(([id, name, count]) => (
        <button type="button" key={id} aria-pressed={value === id} onClick={() => onChange(id)}>
          {name}{count != null && <span>{count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Status({ tone = "", children }) {
  return <span className={`status ${tone}`}>{children}</span>;
}

export function Message({ title, children, error = false }) {
  return (
    <div className="message" role={error ? "alert" : "status"}>
      <h2>{title}</h2>
      {children}
    </div>
  );
}

export function Dialog({ title, onClose, busy = false, wide = false, children }) {
  const ref = useRef(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} className={wide ? "wide" : undefined} aria-labelledby={id} onCancel={event => {
      event.preventDefault();
      if (!busy) onClose();
    }}>
      <div className="between">
        <h2 id={id}>{title}</h2>
        <button type="button" className="icon-button" disabled={busy} aria-label="Close" onClick={onClose}>
          <Icon name="close" size={18} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

// Keep page state inside this component. A new filter key starts at page one.
export function Records({ rows, children, label, pageSize = 20, printAll = false }) {
  const [page, setPage] = useState(0);
  const top = useRef(null);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages - 1);
  const start = current * pageSize;
  const end = Math.min(start + pageSize, rows.length);
  const change = next => {
    setPage(next);
    top.current.scrollIntoView({ block: "start" });
    top.current.focus({ preventScroll: true });
  };
  return (
    <section ref={top} tabIndex={-1} className="records" aria-label={label}>
      {children(printAll ? rows : rows.slice(start, end))}
      {pages > 1 && (
        <div className="pager no-print">
          <span aria-live="polite">{start + 1}–{end} of {rows.length}</span>
          <button className="secondary-button" disabled={!current} onClick={() => change(current - 1)}>
            <Icon name="prev" size={15}/> Previous
          </button>
          <button className="secondary-button" disabled={current === pages - 1} onClick={() => change(current + 1)}>
            Next <Icon name="next" size={15} />
          </button>
        </div>
      )}
    </section>
  );
}
