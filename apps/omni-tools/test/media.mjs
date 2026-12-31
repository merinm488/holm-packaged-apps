import { readFile } from 'node:fs/promises';
import { at, visitor, until, ok, finish } from '../../../scripts/browser.mjs';

const app = 'omni-tools';
const page = await visitor(app);
const external = [];
// CSP may stop an attempted load before it shows up as a network request.
await page.exposeFunction('noteBlockedExternalAsset', (url) => external.push(url));
await page.addInitScript(() => {
  document.addEventListener('securitypolicyviolation', (event) => {
    const value = event.blockedURI;
    if (/^https?:/.test(value) && new URL(value).origin !== location.origin) void window.noteBlockedExternalAsset(value);
  });
});

await page.goto(at(app, '/image-generic/qr-code'));
await until(async () => page.getByRole('img', { name: 'Result', exact: true }).evaluate((img) => img.naturalWidth > 0), 'QR preview is generated locally');
const [qr] = await Promise.all([
  page.waitForEvent('download'), page.getByRole('button', { name: 'Download', exact: true }).click()
]);
const png = await readFile(await qr.path());
ok(qr.suggestedFilename() === 'qr-code.png' && png.subarray(1, 4).toString() === 'PNG', 'QR download is a PNG');

await page.goto(at(app, '/image-generic/compress'));
await page.locator('input[type=file]').setInputFiles({ name: 'qr-code.png', mimeType: 'image/png', buffer: png });
await until(async () => page.getByRole('img', { name: 'Result', exact: true }).evaluate((img) => img.naturalWidth > 0), 'image compression returns a local preview');

function samplePdf() {
  const drawing = '0.1 0.3 0.6 rg 20 30 100 40 re f\n';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 160 100] /Contents 4 0 R >>',
    `<< /Length ${drawing.length} >>\nstream\n${drawing}endstream`
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return String(offset).padStart(10, '0');
  });
  const xref = pdf.length;
  return Buffer.from(pdf + `xref\n0 5\n0000000000 65535 f \n${offsets.map((offset) => `${offset} 00000 n \n`).join('')}trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
}

await page.goto(at(app, '/pdf/form-pdf'));
const worker = page.waitForResponse((response) => response.url() === at(app, '/vendor/pdf.worker.min.js') && response.ok());
await page.locator('input[type=file]').setInputFiles({ name: 'sample.pdf', mimeType: 'application/pdf', buffer: samplePdf() });
await worker;
await until(async () => page.locator('.react-pdf__Page__canvas').evaluate((canvas) => !canvas.hidden && canvas.width > 0), 'PDF form preview renders using the local worker');
ok(!external.length, `no blocked attempts to load remote assets${external.length ? ': ' + external.join(', ') : ''}`);
await finish();
