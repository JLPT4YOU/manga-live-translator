import type { MangaPageItem } from '../types/manga.types.ts';

const MAX_PRELOAD_AHEAD = 3;
const MAX_CACHED_PRELOAD_IMAGES = 12;

export class SequentialImagePreloader {
  private readonly loadedCache = new Map<string, HTMLImageElement>();
  private runToken = 0;

  hasLoaded(url: string): boolean {
    return this.loadedCache.has(url);
  }

  markLoaded(url: string, img?: HTMLImageElement): void {
    if (!url || url.startsWith('data:')) return;
    if (this.loadedCache.has(url)) {
      const existing = this.loadedCache.get(url)!;
      this.loadedCache.delete(url);
      this.loadedCache.set(url, existing);
      return;
    }
    if (this.loadedCache.size >= MAX_CACHED_PRELOAD_IMAGES) {
      const oldestKey = this.loadedCache.keys().next().value;
      if (oldestKey) this.loadedCache.delete(oldestKey);
    }
    this.loadedCache.set(url, img ?? new Image());
  }

  clear(): void {
    this.cancel();
    this.loadedCache.clear();
  }

  cancel(): void {
    this.runToken += 1;
  }

  /**
   * Sequentially preloads up to 3 upcoming pages (+1, +2, +3) one at a time
   * so the active page receives full bandwidth first and CDN connections are not congested.
   */
  preloadUpcoming(pages: MangaPageItem[], currentIndex: number): void {
    const token = ++this.runToken;
    const targets: string[] = [];

    for (let offset = 1; offset <= MAX_PRELOAD_AHEAD; offset += 1) {
      const nextPage = pages[currentIndex + offset];
      if (!nextPage?.displayUrl || nextPage.displayUrl.startsWith('data:')) continue;
      if (this.loadedCache.has(nextPage.displayUrl)) continue;
      targets.push(nextPage.displayUrl);
    }

    if (targets.length === 0) return;

    void (async () => {
      for (const url of targets) {
        if (this.runToken !== token) return;
        await this.loadSingle(url, token);
      }
    })();
  }

  private loadSingle(url: string, token: number): Promise<void> {
    if (this.runToken !== token || this.loadedCache.has(url)) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';

      const finish = (success: boolean) => {
        img.onload = null;
        img.onerror = null;
        if (success && this.runToken === token) {
          this.markLoaded(url, img);
        }
        resolve();
      };

      img.onload = () => finish(true);
      img.onerror = () => finish(false);
      img.src = url;

      if (img.complete && img.naturalWidth > 0) {
        finish(true);
      }
    });
  }
}
