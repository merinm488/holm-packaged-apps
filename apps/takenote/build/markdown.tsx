import React from 'react'
import ReactMarkdown from 'upstream-markdown'

// Pasted notes can contain tracking images. Keep alt text without requesting the image.
const renderers = { image: ({ alt }) => <span>{alt || '[Image]'}</span> }
export default function Markdown(props) {
  return <ReactMarkdown {...props} skipHtml renderers={renderers} />
}
