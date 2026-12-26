// Reject oversized rasters before allocating a full bitmap. Check the encoded
// format as well as the MIME type supplied by the browser.
export async function validateImage(file: File) {
  const data = new DataView(await file.arrayBuffer());
  const valid = (w: number, h: number) => {
    if (w * h > 16_000_000)
      throw new Error("Choose an image up to 16 megapixels.");
    if (!w || !h) throw new Error("Invalid image dimensions.");
  };
  if (
    file.type === "image/png" &&
    data.byteLength >= 33 &&
    data.getUint32(0) === 0x89504e47 &&
    data.getUint32(4) === 0x0d0a1a0a
  ) {
    valid(data.getUint32(16), data.getUint32(20));
    for (let offset = 8; offset + 12 <= data.byteLength;) {
      const tag = data.getUint32(offset + 4);
      if (tag === 0x6163544c) throw new Error("Please use a still image.");
      if (tag === 0x49444154) return;
      offset += data.getUint32(offset) + 12;
    }
  }
  if (
    file.type === "image/jpeg" &&
    data.byteLength >= 4 &&
    data.getUint16(0) === 0xffd8
  ) {
    let offset = 2;
    while (offset + 8 < data.byteLength && data.getUint8(offset) === 255) {
      while (offset < data.byteLength && data.getUint8(offset) === 255)
        offset++;
      if (offset + 8 > data.byteLength) break;
      const code = data.getUint8(offset++);
      if ([0xc0, 0xc1, 0xc2].includes(code)) {
        valid(data.getUint16(offset + 5), data.getUint16(offset + 3));
        return;
      }
      const size = data.getUint16(offset);
      if (size < 2 || code === 0xda) break;
      offset += size;
    }
  }
  throw new Error(
    "This image could not be decoded. Choose a valid JPG or PNG.",
  );
}
