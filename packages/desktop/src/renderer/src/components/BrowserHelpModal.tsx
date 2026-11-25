import { Modal } from './Modal'

export interface BrowserHelpModalProps {
  onClose: () => void
  onGetChrome: () => void
  onChooseBrowser: () => void
}

export function BrowserHelpModal({ onClose, onGetChrome, onChooseBrowser }: BrowserHelpModalProps) {
  return (
    <Modal
      title="No browser found"
      size="sm"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn ghost" onClick={onChooseBrowser}>
            Choose browser…
          </button>
          <button type="button" className="btn primary" onClick={onGetChrome}>
            Get Chrome
          </button>
        </>
      }
    >
      <p>
        TikTok Uploader drives your own Chrome, Edge or Brave, so your TikTok session looks like a
        normal login. None of them were found on this machine.
      </p>
      <p>
        Install one and try again, or point the app at a browser you already have (Settings →
        Browser path).
      </p>
    </Modal>
  )
}
