/**
 * Resize an uploaded image File to keep IndexedDB lean.
 * - Long edge ≤ maxLongEdge (default 1600px)
 * - Re-encoded as JPEG at 0.85 quality
 * - Returns a Blob (ready to store directly in IndexedDB)
 *
 * Throws on unreadable image (e.g., HEIC on browsers without native support).
 */
export async function resizeImage(file, maxLongEdge = 1600, quality = 0.85) {
  const img = await loadImage(file);
  const { naturalWidth: w, naturalHeight: h } = img;
  if (!w || !h) throw new Error('Image could not be read (empty dimensions)');

  const longEdge = Math.max(w, h);
  let outW = w, outH = h;
  if (longEdge > maxLongEdge) {
    const scale = maxLongEdge / longEdge;
    outW = Math.round(w * scale);
    outH = Math.round(h * scale);
  }
  return canvasToBlob(img, outW, outH, quality);
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not decode this image. HEIC files may need to be exported as JPEG first.'));
    };
    img.src = url;
  });
}

function canvasToBlob(img, w, h, quality) {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) { reject(new Error('Canvas not supported')); return; }
    ctx.drawImage(img, 0, 0, w, h);
    canvas.toBlob(
      (blob) => blob ? resolve(blob) : reject(new Error('Image export failed')),
      'image/jpeg',
      quality
    );
  });
}
