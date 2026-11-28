import sharp from 'sharp';
import { sanitizeImage } from './documents.service';

/** Phase 10: public images must not leak GPS/camera metadata. */
describe('sanitizeImage (EXIF strip)', () => {
  it('removes EXIF/GPS from JPEG and keeps a valid image', async () => {
    const withExif = await sharp({
      create: { width: 40, height: 30, channels: 3, background: '#a33' },
    })
      .jpeg()
      .withExif({
        IFD0: { Copyright: 'secret-owner', Make: 'PhoneCam' },
        IFD3: { GPSLatitudeRef: 'N' },
      })
      .toBuffer();
    expect((await sharp(withExif).metadata()).exif).toBeDefined();
    const out = await sanitizeImage(withExif, 'image/jpeg');
    const meta = await sharp(out.body).metadata();
    expect(meta.exif).toBeUndefined();
    expect(meta.format).toBe('jpeg');
    expect(out.body.includes(Buffer.from('secret-owner'))).toBe(false);
  });

  it('applies EXIF orientation before stripping it, and caps very large images', async () => {
    const rotated = await sharp({
      create: { width: 3000, height: 1000, channels: 3, background: '#000' },
    })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const meta = await sharp((await sanitizeImage(rotated, 'image/jpeg')).body).metadata();
    expect(meta.orientation).toBeUndefined();
    expect([meta.width, meta.height]).toEqual([800, 2400]);
  });

  it('rejects broken image data', async () => {
    await expect(
      sanitizeImage(Buffer.from('\xff\xd8\xff not really a jpeg'), 'image/jpeg'),
    ).rejects.toThrow();
  });
});
