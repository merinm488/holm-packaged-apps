import { Document as PdfDocument, Page, pdfjs } from '../node_modules/react-pdf/dist/esm/index.js';

export { Page, pdfjs };
const options = { isEvalSupported: false };
export function Document(props) {
  return <PdfDocument {...props} options={options} />;
}
