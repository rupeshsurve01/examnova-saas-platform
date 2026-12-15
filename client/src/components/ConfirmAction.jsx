import { useEffect, useId, useRef } from "react";

export default function ConfirmAction({
  title, children, action, cancel, onConfirm, disabled, className = "primary-button",
}) {
  const dialog = useRef(null);
  const titleId = useId();

  useEffect(() => {
    // Time can run out while the student is checking the submission summary.
    if (disabled) dialog.current.close();
  }, [disabled]);

  return (
    <>
      <button type="button" className={className} disabled={disabled}
        onClick={() => dialog.current.showModal()}>
        {action}
      </button>
      <dialog className="publish-review" aria-labelledby={titleId} ref={dialog}>
        <h2 className="section-title" id={titleId}>{title}</h2>
        <div className="section-subtitle">{children}</div>
        <div className="confirm-actions">
          <button type="button" className="secondary-button" onClick={() => dialog.current.close()}>
            {cancel}
          </button>
          <button type="button" className="primary-button" disabled={disabled}
            onClick={() => {
              dialog.current.close();
              onConfirm();
            }}>
            {action}
          </button>
        </div>
      </dialog>
    </>
  );
}
