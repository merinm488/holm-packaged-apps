import React from 'react'
import Input from 'upstream/components/Input'
import { fileToDataURL } from 'upstream/lib/util'

export default function ImagePicker({ onChange }) {
  return <div className="holm-image">
    <label>Background image from this device
      <Input type="file" accept="image/png,image/jpeg,image/gif,image/webp,image/avif" onChange={async event => {
        const [file] = event.target.files
        if (!file || !/^image\/(png|jpeg|gif|webp|avif)$/.test(file.type)) return
        onChange({ backgroundImage: await fileToDataURL(file), backgroundImageSelection: null })
      }} />
    </label>
    <button type="button" onClick={() => onChange({ backgroundImage: null, backgroundImageSelection: null })}>Remove image</button>
  </div>
}
