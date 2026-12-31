// Preserve focus and the user's selection around the legacy clipboard helper.
module.exports = () => {
  const selection = document.getSelection()
  const ranges = Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i).cloneRange())
  const focused = document.activeElement
  if (focused instanceof HTMLElement) focused.blur()
  selection.removeAllRanges()
  return () => {
    selection.removeAllRanges()
    for (const range of ranges) selection.addRange(range)
    if (focused instanceof HTMLElement) focused.focus({ preventScroll: true })
  }
}
