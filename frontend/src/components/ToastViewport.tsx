import { useToasts } from '../hooks/useToasts'
import { CheckIcon, FlameIcon, XIcon } from './Icons'

function KindIcon({ kind }: { kind: string }) {
  if (kind === 'success') return <CheckIcon size={16} />
  if (kind === 'error') return <XIcon size={14} />
  return <FlameIcon size={16} />
}

export function ToastViewport() {
  const { toasts, dismiss } = useToasts()

  if (toasts.length === 0) return null

  return (
    <div className="toast-viewport" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.kind}`}>
          {t.kind === 'pending' ? (
            <span className="toast-spinner" aria-hidden="true" />
          ) : (
            <span className="toast-icon"><KindIcon kind={t.kind} /></span>
          )}
          <div className="toast-body">
            <div className="toast-title">{t.title}</div>
            {t.message && <div className="toast-message">{t.message}</div>}
            {t.link && (
              <a className="toast-link" href={t.link.href} target="_blank" rel="noreferrer noopener">
                {t.link.label}
              </a>
            )}
          </div>
          <button className="toast-dismiss" onClick={() => dismiss(t.id)} aria-label="Dismiss">×</button>
        </div>
      ))}
    </div>
  )
}
