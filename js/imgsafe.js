/* Safe image intake. Every picture the user picks is (1) checked by its real bytes, not its name or MIME,
   (2) decoded and drawn again on a canvas, so only pixels survive: EXIF/GPS, embedded scripts, SVG/HTML,
   polyglot files and appended payloads are all dropped. Only the new copy is ever stored or uploaded. */
export const MAX_IMG_BYTES = 12 * 1024 * 1024;

export function sniffImage(buf) {
  const b = new Uint8Array(buf.slice(0, 16));
  const eq = (o, s) => [...s].every((c, i) => b[o + i] === c.charCodeAt(0));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && eq(1, 'PNG') && b[4] === 0x0d && b[5] === 0x0a) return 'image/png';
  if (eq(0, 'RIFF') && eq(8, 'WEBP')) return 'image/webp';
  if (eq(0, 'GIF8')) return 'image/gif';
  return '';
}

export async function assertSafeImage(file) {
  if (!file || !file.size) throw new Error('Picture khali hai');
  if (file.size > MAX_IMG_BYTES) throw new Error('Picture bohat bari hai (12 MB tak)');
  const head = await file.slice(0, 16).arrayBuffer();
  if (!sniffImage(head)) throw new Error('Sirf JPG, PNG ya WebP picture chalegi');
  return true;
}

/* Profile picture: square crop, small, JPEG. Returns a data URL made from fresh pixels only. */
export async function safeAvatar(file, size = 256) {
  await assertSafeImage(file);
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Picture khul nahi saki')); i.src = url; });
    const s = Math.min(im.width, im.height);
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, size, size);
    cx.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, size, size);
    return cv.toDataURL('image/jpeg', 0.82);
  } finally { URL.revokeObjectURL(url); }
}
