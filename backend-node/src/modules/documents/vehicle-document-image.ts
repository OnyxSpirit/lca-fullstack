import sharp from 'sharp';

export async function prepareVehicleDocumentImage(buffer: Buffer, width: number, height: number) {
  return sharp(buffer, { limitInputPixels: 25_000_000 })
    .rotate()
    .resize(width, height, { fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 85 })
    .toBuffer();
}
