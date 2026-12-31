// Use only the browser's built-in HEIC decoder; no bundled LGPL decoder.
export async function isHeic(blob) {
  if (/^image\/hei[cf](?:-sequence)?$/i.test(blob.type) || /\.hei[cf]$/i.test(blob.name ?? '')) return true;
  const header = new TextDecoder().decode(await blob.slice(4, 64).arrayBuffer());
  return header.startsWith('ftyp') && /hei[cfmsx]|mif1/.test(header.slice(4));
}

export async function heicTo({ blob, type, quality }) {
  let bitmap;
  try { bitmap = await createImageBitmap(blob); }
  catch { throw new Error('This browser cannot decode HEIC. Convert the image on your device first.'); }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    return await new Promise((resolve, reject) => canvas.toBlob((file) => {
      if (file) resolve(file);
      else reject(new Error('Could not export the decoded image.'));
    }, type, quality));
  } finally { bitmap.close(); }
}
