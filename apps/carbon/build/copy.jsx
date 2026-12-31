import React from 'react'
import Button from 'upstream/components/Button'
import Popout, { managePopout } from 'upstream/components/Popout'
import CopyIcon from 'upstream/components/svg/Copy'
import { COLORS } from 'upstream/lib/constants'

function CopyMenu({ isVisible, toggleVisibility, copyImage }) {
  const [status, setStatus] = React.useState('')
  const saved = new URLSearchParams(location.search).has('snippet')
  return <div className="holm-copy">
    <Button center border large padding="0 16px" color={COLORS.SECONDARY} title="Copy menu" onClick={toggleVisibility}>
      <CopyIcon size={16} color={COLORS.SECONDARY} />
    </Button>
    <Popout hidden={!isVisible} borderColor={COLORS.SECONDARY} pointerRight="18px" style={{ width: 160, right: 0 }}>
      <div className="holm-copy-items">
        {navigator.clipboard && typeof ClipboardItem === 'function' && <button type="button" onClick={() => copyImage()}>Copy image</button>}
        {saved && <button type="button" onClick={async () => {
          try { await navigator.clipboard.writeText(location.href); setStatus('Copied private link.') }
          catch { setStatus('Could not copy the link.') }
        }}>Copy private link</button>}
        {status && <small role="status">{status}</small>}
        {!saved && !navigator.clipboard && <small>Use Export to save an image.</small>}
      </div>
    </Popout>
  </div>
}
export default managePopout(CopyMenu)
