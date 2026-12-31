import imageCompression from '../node_modules/browser-image-compression/dist/browser-image-compression.mjs';

export default function compress(image, options) {
  return imageCompression(image, { ...options, libURL: '/vendor/browser-image-compression.js' });
}
