export type GalleryLanguage = 'japanese' | 'english' | 'chinese' | 'unknown';

export type GallerySortMode = 'date' | 'popular-today' | 'popular-week' | 'popular';

export type GalleryTagType =
  | 'artist'
  | 'group'
  | 'parody'
  | 'character'
  | 'tag'
  | 'language'
  | 'category';

export interface GalleryTag {
  id: number;
  type: GalleryTagType;
  name: string;
  count?: number;
}

export interface GalleryPageAsset {
  pageNumber: number;
  imageUrl: string;
  thumbnailUrl: string;
  width?: number;
  height?: number;
}

export interface GallerySummary {
  id: number;
  mediaId: string;
  title: string;
  englishTitle: string;
  japaneseTitle: string;
  prettyTitle: string;
  coverUrl: string;
  coverWidth?: number;
  coverHeight?: number;
  numPages: number;
  numFavorites?: number;
  uploadDate?: number;
  language: GalleryLanguage;
  artists: string[];
  tags: GalleryTag[];
  tagIds: number[];
}

export interface GalleryDetail extends GallerySummary {
  pages: GalleryPageAsset[];
  scanlator?: string;
}

export interface CatalogListResponse {
  items: GallerySummary[];
  numPages: number;
  currentPage: number;
  perPage: number;
  total?: number;
}

export interface GalleryDetailResponse {
  gallery: GalleryDetail;
  related: GallerySummary[];
}

export interface BookmarkedGallery {
  id: number;
  title: string;
  coverUrl: string;
  language: GalleryLanguage;
  numPages: number;
  artist: string;
  savedAt: number;
}
