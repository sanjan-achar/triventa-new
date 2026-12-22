import { useState, useEffect, useCallback, useRef } from 'react';

const GALLERY_API_URL =
  'https://script.google.com/macros/s/AKfycbxBbHLHB_hXSUeKWt8tuwT_wmgOIaoiJnfjYkYa4AMJyYhcXhET1Ap-vMTi4wxBONnxCw/exec';

const DESKTOP_PHOTOS_PER_PAGE = 12;
const MOBILE_PHOTOS_PER_PAGE = 6;

function isValidPhoto(item) {
  return (
    item &&
    typeof item === 'object' &&
    typeof item.thumbUrl === 'string' &&
    item.thumbUrl.trim().length > 0 &&
    typeof item.fullUrl === 'string' &&
    item.fullUrl.trim().length > 0
  );
}

function PhotoGallery() {
  const [photos, setPhotos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const [isFullImageLoaded, setIsFullImageLoaded] = useState(false);
  const [fullImageError, setFullImageError] = useState(false);
  const [fetchAttempt, setFetchAttempt] = useState(0);
  const [photosPerPage, setPhotosPerPage] = useState(() =>
    window.matchMedia('(max-width: 499px)').matches
      ? MOBILE_PHOTOS_PER_PAGE
      : DESKTOP_PHOTOS_PER_PAGE
  );

  const lastFocusedRef = useRef(null);
  const closeButtonRef = useRef(null);
  const sectionRef = useRef(null);
  const touchStartRef = useRef(null);

  useEffect(() => {
    const mobileQuery = window.matchMedia('(max-width: 499px)');
    const updatePhotosPerPage = () => {
      setPhotosPerPage(
        mobileQuery.matches ? MOBILE_PHOTOS_PER_PAGE : DESKTOP_PHOTOS_PER_PAGE
      );
      setCurrentPage(1);
      setLightboxIndex(null);
    };

    updatePhotosPerPage();
    mobileQuery.addEventListener('change', updatePhotosPerPage);
    return () => mobileQuery.removeEventListener('change', updatePhotosPerPage);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let isMounted = true;

    async function loadPhotos() {
      setIsLoading(true);
      setError(null);

      try {
        // Plain GET request with no custom headers to avoid Google Apps Script CORS preflight
        const response = await fetch(GALLERY_API_URL, {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`Gallery request failed (${response.status})`);
        }

        const data = await response.json();
        if (!Array.isArray(data)) {
          throw new Error('Unexpected gallery feed format.');
        }

        const validPhotos = data.filter(isValidPhoto).map((item, idx) => ({
          name: typeof item.name === 'string' && item.name.trim() ? item.name.trim() : `Gallery photo ${idx + 1}`,
          created: typeof item.created === 'number' ? item.created : 0,
          thumbUrl: item.thumbUrl.trim(),
          fullUrl: item.fullUrl.trim(),
        }));

        if (isMounted) {
          setPhotos(validPhotos);
          setCurrentPage(1);
          setLightboxIndex(null);
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        if (isMounted) {
          setError('We could not load the photo gallery right now. Please try again shortly.');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadPhotos();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [fetchAttempt]);

  const totalPages = Math.max(1, Math.ceil(photos.length / photosPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * photosPerPage;
  const pagePhotos = photos.slice(startIndex, startIndex + photosPerPage);

  const activePhoto = lightboxIndex !== null ? photos[lightboxIndex] : null;

  const openLightbox = useCallback((globalIdx) => {
    lastFocusedRef.current = document.activeElement;
    setIsFullImageLoaded(false);
    setFullImageError(false);
    setLightboxIndex(globalIdx);
  }, []);

  const closeLightbox = useCallback(() => {
    setLightboxIndex(null);
    const prevEl = lastFocusedRef.current;
    if (prevEl && typeof prevEl.focus === 'function') {
      requestAnimationFrame(() => prevEl.focus());
    }
  }, []);

  const goToRelativePhoto = useCallback(
    (delta) => {
      if (photos.length === 0) return;
      setIsFullImageLoaded(false);
      setFullImageError(false);
      setLightboxIndex((prev) => {
        if (prev === null) return null;
        const nextIdx = (prev + delta + photos.length) % photos.length;
        const nextPage = Math.floor(nextIdx / photosPerPage) + 1;
        setCurrentPage(nextPage);
        return nextIdx;
      });
    },
    [photos.length, photosPerPage]
  );

  // Lightbox keyboard navigation, focus, & scroll lock
  useEffect(() => {
    if (lightboxIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    if (closeButtonRef.current) {
      closeButtonRef.current.focus();
    }

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeLightbox();
      } else if (e.key === 'ArrowRight') {
        goToRelativePhoto(1);
      } else if (e.key === 'ArrowLeft') {
        goToRelativePhoto(-1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [lightboxIndex, closeLightbox, goToRelativePhoto]);

  const handlePageChange = (nextPage) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    if (clamped === safePage) return;
    setCurrentPage(clamped);
    if (sectionRef.current) {
      sectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleTouchStart = (event) => {
    const touch = event.changedTouches[0];
    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
    };
  };

  const handleTouchEnd = (event) => {
    if (!touchStartRef.current) return;

    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - touchStartRef.current.x;
    const deltaY = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.abs(deltaX) < 45 || Math.abs(deltaX) <= Math.abs(deltaY)) return;

    if (deltaX < 0) {
      handlePageChange(safePage + 1);
    } else {
      handlePageChange(safePage - 1);
    }
  };

  return (
    <section id="gallery" className="gallery-section" ref={sectionRef}>
      <div className="gallery-container">
        <div className="section-header text-center">
          <h2 className="section-title">Moments in Every Frame</h2>
          <p className="section-subtitle">
            Explore a curated collection of moments and visuals from the Triventa journey.
          </p>
        </div>

        {isLoading ? (
          <div className="gallery-grid" aria-busy="true" aria-label="Loading gallery photos">
            {Array.from({ length: photosPerPage }, (_, idx) => (
              <div key={idx} className="gallery-tile gallery-skeleton" aria-hidden="true" />
            ))}
          </div>
        ) : error ? (
          <div className="gallery-state-panel" role="alert">
            <p className="gallery-state-title">Gallery Unavailable</p>
            <p className="gallery-state-desc">{error}</p>
            <button
              type="button"
              className="gallery-retry-btn"
              onClick={() => setFetchAttempt((count) => count + 1)}
            >
              Try Again
            </button>
          </div>
        ) : photos.length === 0 ? (
          <div className="gallery-state-panel">
            <p className="gallery-state-title">No Photos Yet</p>
            <p className="gallery-state-desc">
              New photographs will appear here as soon as they are uploaded.
            </p>
          </div>
        ) : (
          <>
            <div
              className="gallery-grid"
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              {pagePhotos.map((photo, idx) => {
                const globalIdx = startIndex + idx;
                return (
                  <button
                    key={`${photo.fullUrl}-${globalIdx}`}
                    type="button"
                    className="gallery-tile"
                    onClick={() => openLightbox(globalIdx)}
                    aria-label={`View photo ${globalIdx + 1} of ${photos.length}: ${photo.name}`}
                  >
                    <img
                      src={photo.thumbUrl}
                      alt={photo.name}
                      className="gallery-image"
                      loading="lazy"
                    />
                    <span className="gallery-tile-overlay" aria-hidden="true">
                      <span className="gallery-zoom-icon">⤢</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <nav className="gallery-pagination" aria-label="Gallery pagination">
              <button
                type="button"
                className="gallery-page-btn"
                onClick={() => handlePageChange(safePage - 1)}
                disabled={safePage === 1}
              >
                ← Previous
              </button>
              <span className="gallery-page-indicator" aria-live="polite">
                Page {safePage} of {totalPages}
              </span>
              <button
                type="button"
                className="gallery-page-btn"
                onClick={() => handlePageChange(safePage + 1)}
                disabled={safePage === totalPages}
              >
                Next →
              </button>
            </nav>
          </>
        )}
      </div>

      {activePhoto && (
        <div
          className="gallery-lightbox-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`Photo ${lightboxIndex + 1} of ${photos.length}: ${activePhoto.name}`}
          onClick={closeLightbox}
        >
          <button
            ref={closeButtonRef}
            type="button"
            className="gallery-lightbox-close"
            onClick={closeLightbox}
            aria-label="Close gallery viewer"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="22" height="22">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>

          <button
            type="button"
            className="gallery-lightbox-nav gallery-lightbox-prev"
            onClick={(e) => {
              e.stopPropagation();
              goToRelativePhoto(-1);
            }}
            disabled={photos.length <= 1}
            aria-label="Previous photo"
          >
            ‹
          </button>

          <div className="gallery-lightbox-stage" onClick={(e) => e.stopPropagation()}>
            <div className="gallery-lightbox-media">
              {!isFullImageLoaded && !fullImageError && (
                <div className="gallery-lightbox-loading" aria-live="polite">
                  Loading full resolution…
                </div>
              )}
              {fullImageError ? (
                <div className="gallery-lightbox-fallback">
                  <img
                    src={activePhoto.thumbUrl}
                    alt={activePhoto.name}
                    className="gallery-lightbox-image"
                  />
                </div>
              ) : (
                <img
                  key={activePhoto.fullUrl}
                  src={activePhoto.fullUrl}
                  alt={activePhoto.name}
                  className={`gallery-lightbox-image${isFullImageLoaded ? ' loaded' : ''}`}
                  onLoad={() => setIsFullImageLoaded(true)}
                  onError={() => setFullImageError(true)}
                />
              )}
            </div>
            <div className="gallery-lightbox-caption">
              <span className="gallery-lightbox-name">{activePhoto.name}</span>
              <span className="gallery-lightbox-counter">
                {lightboxIndex + 1} / {photos.length}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="gallery-lightbox-nav gallery-lightbox-next"
            onClick={(e) => {
              e.stopPropagation();
              goToRelativePhoto(1);
            }}
            disabled={photos.length <= 1}
            aria-label="Next photo"
          >
            ›
          </button>
        </div>
      )}
    </section>
  );
}

export default PhotoGallery;
