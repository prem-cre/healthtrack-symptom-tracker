/** Inline feedback message. `onAction` renders an optional action button (e.g. Retry). */
export default function Banner({ kind = "error", children, actionLabel, onAction }) {
  return (
    <div className={`banner banner--${kind}`} role={kind === "error" ? "alert" : "status"}>
      <span>{children}</span>
      {onAction && (
        <button type="button" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
