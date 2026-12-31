import React from 'react'

// Convert local files to the shape the upstream Editor expects.
const supportedImage = /^image\/(?:png|jpeg|gif|webp|avif)$/
export default function Dropzone({ onDrop, children }) {
  const [depth, setDepth] = React.useState(0)
  const [error, setError] = React.useState('')
  const isFile = event => event.dataTransfer.types.includes('Files')
  return <div onDragEnter={event => {
    if (isFile(event)) { event.preventDefault(); setDepth(n => n + 1) }
  }} onDragOver={event => {
    if (isFile(event)) event.preventDefault()
  }} onDragLeave={event => {
    if (isFile(event)) setDepth(n => Math.max(0, n - 1))
  }} onDrop={event => {
    if (!isFile(event)) return
    event.preventDefault()
    setDepth(0)
    setError('')
    const [file] = event.dataTransfer.files
    if (!file) return
    const image = supportedImage.test(file.type)
    if (file.type.startsWith('image/') && !image) {
      setError('Choose a PNG, JPEG, GIF, WebP or AVIF image.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => onDrop([{ type: image ? file.type : 'text/plain', content: reader.result }])
    reader.onerror = () => setError('Could not read the dropped file.')
    if (image) reader.readAsDataURL(file)
    else reader.readAsText(file)
  }}>
    {children({ canDrop: depth > 0 })}
    {error && <p className="holm-error" role="alert">{error}</p>}
  </div>
}
