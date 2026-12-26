import fs from 'node:fs';
import path from 'node:path';
import {
  NOSOTROS_ALBUM_MANIFEST,
  type AlbumPhoto,
} from '@/lib/nosotros-album-manifest';

const ALBUM_PUBLIC_DIR = path.join(process.cwd(), 'public', 'images', 'album-ddc');

export function loadNosotrosAlbumPhotos(): AlbumPhoto[] {
  try {
    if (!fs.existsSync(ALBUM_PUBLIC_DIR)) {
      return [];
    }
    return NOSOTROS_ALBUM_MANIFEST.filter((photo) =>
      fs.existsSync(path.join(ALBUM_PUBLIC_DIR, photo.filename))
    );
  } catch {
    return NOSOTROS_ALBUM_MANIFEST;
  }
}
