/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Cleans a filename and tries to extract the artist and title.
 */
export function getCleanFileName(filename: string): { title: string; artist: string } {
  // Remove extension
  const lastDotIdx = filename.lastIndexOf('.');
  const nameWithoutExt = lastDotIdx !== -1 ? filename.substring(0, lastDotIdx) : filename;

  if (nameWithoutExt.includes(' - ')) {
    const parts = nameWithoutExt.split(' - ');
    const artist = parts[0].trim();
    const title = parts.slice(1).join(' - ').trim();
    return { title, artist };
  }

  return { title: nameWithoutExt, artist: "Artista Desconocido" };
}

/**
 * Generates two harmonious gradient colors deterministically from a text string seed.
 * Uses HSL with fixed saturation and lightness to ensure vibrant and high-quality dark mode looks.
 */
export function generateGradientColors(seed: string): { from: string; to: string } {
  let hash1 = 0;
  let hash2 = 0;
  for (let i = 0; i < seed.length; i++) {
    hash1 = seed.charCodeAt(i) + ((hash1 << 5) - hash1);
    hash2 = seed.charCodeAt(i) * 31 + ((hash2 << 5) - hash2);
  }

  const h1 = Math.abs(hash1) % 360;
  // Generate second hue 120-180 degrees apart to be harmonious and high-contrast
  const h2 = (h1 + 130 + (Math.abs(hash2) % 50)) % 360;

  const s1 = 70 + (Math.abs(hash1) % 15); // 70% to 85%
  const s2 = 70 + (Math.abs(hash2) % 15);

  const l1 = 40 + (Math.abs(hash1) % 12); // 40% to 52%
  const l2 = 45 + (Math.abs(hash2) % 12);

  return {
    from: `hsl(${h1}, ${s1}%, ${l1}%)`,
    to: `hsl(${h2}, ${s2}%, ${l2}%)`
  };
}

/**
 * Parses audio file metadata (ID3 tags) via jsmediatags CDN loaded on the window.
 * Falls back to filename parsing on failure.
 */
export function readMetadata(
  file: File
): Promise<{ title: string; artist: string; album: string; coverUrl: string | null }> {
  return new Promise((resolve) => {
    const jsmediatags = (window as any).jsmediatags;
    if (!jsmediatags) {
      resolve(fallbackMetadata(file));
      return;
    }

    jsmediatags.read(file, {
      onSuccess: (tag: any) => {
        const tags = tag.tags;
        let coverUrl: string | null = null;

        if (tags.picture) {
          const { data, format } = tags.picture;
          try {
            let base64String = "";
            for (let i = 0; i < data.length; i++) {
              base64String += String.fromCharCode(data[i]);
            }
            coverUrl = `data:${format};base64,${window.btoa(base64String)}`;
          } catch (e) {
            console.error("Failed to parse cover image data", e);
          }
        }

        const parsedName = getCleanFileName(file.name);
        resolve({
          title: tags.title?.trim() || parsedName.title,
          artist: tags.artist?.trim() || parsedName.artist,
          album: tags.album?.trim() || "Álbum Desconocido",
          coverUrl
        });
      },
      onError: (error: any) => {
        console.warn("jsmediatags error, using fallback name parsing:", error);
        resolve(fallbackMetadata(file));
      }
    });
  });
}

function fallbackMetadata(file: File) {
  const parsed = getCleanFileName(file.name);
  return {
    title: parsed.title,
    artist: parsed.artist,
    album: "Álbum Desconocido",
    coverUrl: null
  };
}

/**
 * Formats a duration in seconds into 'm:ss' or 'h:mm:ss'
 */
export function formatTime(seconds: number): string {
  if (isNaN(seconds) || seconds === Infinity || seconds < 0) return "0:00";
  
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  
  const paddedS = s < 10 ? `0${s}` : s;
  
  if (h > 0) {
    const paddedM = m < 10 ? `0${m}` : m;
    return `${h}:${paddedM}:${paddedS}`;
  }
  
  return `${m}:${paddedS}`;
}
