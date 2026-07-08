/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Track {
  id: string;
  file?: File;
  title: string;
  artist: string;
  album: string;
  duration: number; // in seconds
  url: string; // Object URL or external URL
  coverUrl: string | null; // Base64, object URL, or external URL of album art
  gradientFrom: string; // Dynamic placeholder gradient start color
  gradientTo: string; // Dynamic placeholder gradient end color
  source?: 'local' | 'spotify';
}

export type RepeatMode = 'none' | 'one' | 'all';
