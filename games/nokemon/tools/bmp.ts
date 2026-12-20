// indexed bmp writer, in the shape butano's grit accepts: an uncompressed BITMAPINFOHEADER, 4 or 8
// bits per pixel, a full 16 or 256 colour palette, rows bottom up and padded to 4 bytes. palette
// index 0 is the transparent colour.

export type Rgb = [number, number, number];

export function encodeBmp(width: number, height: number, indices: Uint8Array, palette: Rgb[], bpp: 4 | 8) {
  const colours = bpp === 4 ? 16 : 256;
  if (palette.length > colours) throw new Error(`${palette.length} colours don't fit ${bpp} bits per pixel`);
  const rowBytes = Math.ceil((width * bpp) / 8 / 4) * 4;
  const pixelsAt = 14 + 40 + colours * 4;
  const out = new Uint8Array(pixelsAt + rowBytes * height);
  const view = new DataView(out.buffer);
  out[0] = 0x42;
  out[1] = 0x4d;
  view.setUint32(2, out.length, true);
  view.setUint32(10, pixelsAt, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, bpp, true);
  view.setUint32(34, rowBytes * height, true);
  view.setUint32(46, colours, true);
  palette.forEach(([r, g, b], i) => {
    out[54 + i * 4] = b;
    out[55 + i * 4] = g;
    out[56 + i * 4] = r;
  });
  for (let y = 0; y < height; y++) {
    const row = pixelsAt + (height - 1 - y) * rowBytes;
    for (let x = 0; x < width; x++) {
      const v = indices[y * width + x];
      if (bpp === 8) out[row + x] = v;
      else out[row + (x >> 1)] |= x & 1 ? v : v << 4;
    }
  }
  return out;
}
