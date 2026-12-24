// A picture as the papers take it (slice A-08-08): `data:image/png;base64,…` and nothing else, so that a
// page of `@shifa/print-templates` never loads an address.

export function dataUrlOf(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(reader.result as string);
    };
    reader.onerror = () => {
      reject(new Error('the picture could not be read'));
    };
    reader.readAsDataURL(blob);
  });
}

/** A paper shows a logo at 17 mm: this many pixels are more than a printer uses. */
const PREVIEW_SIDE = 800;

/** Any picture the browser reads, as a PNG for the sample; the server makes its own from the file. */
export async function pngUrlOf(file: Blob, png: boolean): Promise<string> {
  if (png) return dataUrlOf(new Blob([file], { type: 'image/png' }));
  const source = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const scale = Math.min(1, PREVIEW_SIDE / Math.max(source.width, source.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(source.width * scale));
    canvas.height = Math.max(1, Math.round(source.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('no canvas');
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } finally {
    source.close();
  }
}
