import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { PageTranslationStatus } from '../types/manga.types.ts';

function appendRetryParam(url: string, nonce: number): string {
  if (!url || nonce <= 0 || url.startsWith('data:')) return url;
  return `${url}${url.includes('?') ? '&' : '?'}_imgRetry=${nonce}`;
}

export function usePageImageLoader(
  displayUrl: string,
  pageStatus: PageTranslationStatus,
  imgRef: RefObject<HTMLImageElement | null>
) {
  const [retryNonce, setRetryNonce] = useState(0);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [isReloading, setIsReloading] = useState(false);
  const [isStalled, setIsStalled] = useState(false);
  const autoRecoveredOnDoneRef = useRef(false);

  useEffect(() => {
    setRetryNonce(0);
    setImgLoaded(false);
    setImgError(false);
    setIsReloading(false);
    setIsStalled(false);
    autoRecoveredOnDoneRef.current = false;
  }, [displayUrl]);

  const effectiveImageUrl = useMemo(
    () => appendRetryParam(displayUrl, retryNonce),
    [displayUrl, retryNonce]
  );

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete) {
      if (img.naturalWidth > 0) {
        setImgLoaded(true);
        setImgError(false);
        setIsReloading(false);
        setIsStalled(false);
      } else if (retryNonce === 0 && effectiveImageUrl) {
        setImgLoaded(false);
        setImgError(true);
        setIsReloading(false);
      }
      return;
    }
    setImgLoaded(false);
    setImgError(false);
  }, [effectiveImageUrl, imgRef, retryNonce]);

  useEffect(() => {
    if (!effectiveImageUrl || imgLoaded || imgError) {
      setIsStalled(false);
      return;
    }
    const timer = setTimeout(() => {
      setIsStalled(true);
    }, 8000);
    return () => clearTimeout(timer);
  }, [effectiveImageUrl, imgLoaded, imgError]);

  const reloadImage = useCallback(() => {
    if (!displayUrl) return;
    setImgLoaded(false);
    setImgError(false);
    setIsStalled(false);
    setIsReloading(true);
    setRetryNonce((n) => n + 1);
  }, [displayUrl]);

  // If translation finished (likely populating the backend image cache) while <img> had errored,
  // automatically trigger one clean reload so the image recovers without manual intervention.
  useEffect(() => {
    if (pageStatus === 'done' && imgError && !autoRecoveredOnDoneRef.current) {
      autoRecoveredOnDoneRef.current = true;
      reloadImage();
    }
  }, [pageStatus, imgError, reloadImage]);

  const handleImgLoad = useCallback(() => {
    setImgLoaded(true);
    setImgError(false);
    setIsReloading(false);
    setIsStalled(false);
  }, []);

  const handleImgError = useCallback(() => {
    setImgLoaded(false);
    setImgError(true);
    setIsReloading(false);
    setIsStalled(false);
  }, []);

  return {
    effectiveImageUrl,
    imgLoaded,
    imgError,
    isReloading,
    showReloadButton: imgError || isStalled || isReloading,
    reloadImage,
    handleImgLoad,
    handleImgError,
  };
}
