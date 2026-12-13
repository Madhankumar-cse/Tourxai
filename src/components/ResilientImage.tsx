import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Compass, ExternalLink, RefreshCw } from 'lucide-react';
import { PhotoAttribution } from '../types/tourism';
import { readCachedDestinationPhotoUrl } from '../domain/offline-storage';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  attribution?: PhotoAttribution;
  showAttributionBadge?: boolean;
  badgePosition?: 'bottom-right' | 'top-right';
  priority?: boolean;
  preferOfflineCache?: boolean;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel,
  attribution,
  showAttributionBadge = false,
  badgePosition = 'bottom-right',
  priority = false,
  preferOfflineCache = false,
}) => {
  const [hasError, setHasError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showInfo, setShowInfo] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [cachedObjectUrl, setCachedObjectUrl] = useState<string | null>(null);
  const [triedOfflineCache, setTriedOfflineCache] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const badgeContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showInfo) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        badgeContainerRef.current &&
        !badgeContainerRef.current.contains(e.target as Node)
      ) {
        setShowInfo(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowInfo(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [showInfo]);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    setHasError(false);
    setShowInfo(false);
    setCachedObjectUrl(null);
    setTriedOfflineCache(false);

    if (preferOfflineCache && src) {
      setIsLoading(true);
      readCachedDestinationPhotoUrl(src).then((url) => {
        if (!active) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        if (url) {
          createdUrl = url;
          setCachedObjectUrl(url);
          setTriedOfflineCache(true);
        } else {
          setTriedOfflineCache(true);
        }
      });
    } else {
      const img = imgRef.current;
      if (img && img.complete && img.naturalWidth > 0) {
        setIsLoading(false);
      } else {
        setIsLoading(true);
      }
    }

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [src, retryCount, preferOfflineCache]);

  // Revoke object URL created during onError fallback on unmount
  useEffect(() => {
    return () => {
      if (cachedObjectUrl) {
        URL.revokeObjectURL(cachedObjectUrl);
      }
    };
  }, [cachedObjectUrl]);

  const resolvedSrc = cachedObjectUrl || src;

  if (hasError || !src) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center bg-gradient-to-br from-stone-800 via-stone-900 to-amber-950 text-stone-200 p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Compass className="w-8 h-8 text-amber-400/80 mb-2 shrink-0" />
        <span className="font-display text-sm font-medium tracking-tight text-stone-100">
          {fallbackLabel || alt}
        </span>
        <span className="text-xs text-amber-200 mt-1 font-medium">
          Authentic photo offline — download pack to view
        </span>
        {src && (
          <button
            type="button"
            onClick={() => {
              setHasError(false);
              setIsLoading(true);
              setTriedOfflineCache(false);
              setCachedObjectUrl(null);
              setRetryCount((c) => c + 1);
            }}
            className="mt-3 inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium bg-stone-800 hover:bg-stone-700 text-stone-300 rounded border border-stone-700 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            Retry
          </button>
        )}
      </div>
    );
  }

  const badgePosClass =
    badgePosition === 'top-right' ? 'top-2.5 right-2.5' : 'bottom-2 right-2';
  const popoverPosClass =
    badgePosition === 'top-right' ? 'top-7 right-0' : 'bottom-7 right-0';

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {isLoading && (
        <div
          aria-busy="true"
          className="absolute inset-0 tn-skeleton bg-stone-200 flex items-center justify-center text-stone-500"
        >
          <Camera className="w-6 h-6 opacity-35" />
        </div>
      )}

      <img
        ref={imgRef}
        key={`${resolvedSrc}-${retryCount}`}
        src={resolvedSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onLoad={() => setIsLoading(false)}
        onError={async () => {
          if (!triedOfflineCache && src) {
            setTriedOfflineCache(true);
            const cachedUrl = await readCachedDestinationPhotoUrl(src);
            if (cachedUrl) {
              setCachedObjectUrl(cachedUrl);
              setIsLoading(false);
              return;
            }
          }
          setIsLoading(false);
          setHasError(true);
        }}
        className={`w-full h-full object-cover transition-opacity duration-300 ${
          isLoading ? 'opacity-0' : 'opacity-100'
        }`}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
      />

      {/* Verified Authentic Photograph Indicator & Source Badge */}
      {showAttributionBadge && attribution && !isLoading && (
        <div ref={badgeContainerRef} className={`absolute ${badgePosClass} z-20`}>
          <button
            type="button"
            aria-expanded={showInfo}
            aria-label="View authentic photograph license and attribution"
            onClick={(e) => {
              e.stopPropagation();
              setShowInfo((prev) => !prev);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium bg-black/80 hover:bg-black text-stone-100 backdrop-blur-xs rounded shadow-xs border border-white/25 transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
            <span>Verified Photo</span>
          </button>

          {showInfo && (
            <div
              onClick={(e) => e.stopPropagation()}
              className={`absolute ${popoverPosClass} w-64 p-2.5 bg-stone-900/95 backdrop-blur-md text-stone-200 text-[11px] rounded-lg shadow-xl border border-stone-700 z-30`}
            >
              <div className="flex items-center justify-between pb-1 mb-1 border-b border-stone-800">
                <span className="font-semibold text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  Authentic Photograph
                </span>
                <span className="text-[10px] text-stone-400">{attribution.license}</span>
              </div>
              <p className="text-stone-300 truncate font-medium">
                Credit: {attribution.author}
              </p>
              <div className="mt-2 flex items-center justify-between pt-1 border-t border-stone-800 text-[10px]">
                <a
                  href={attribution.sourcePageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-amber-400 hover:underline inline-flex items-center gap-0.5"
                >
                  Commons Page <ExternalLink className="w-2.5 h-2.5" />
                </a>
                <a
                  href={attribution.licenseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-stone-400 hover:text-stone-200"
                >
                  {attribution.license}
                </a>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
