/**
 * PhotoCarouselModal — main photo viewer.
 *
 * Honors the READ_ONLY flag from useAreaPhotos: when true, the modal is
 * purely a viewer with no upload button, no edit/delete affordances, and
 * no upload sub-dialog.
 *
 *  Layout (read-only mode):
 *    ┌──────────────────────────────────────┐
 *    │ Title                            ×   │
 *    ├──────────────────────────────────────┤
 *    │           [BIG MAIN IMAGE]           │
 *    │                                      │
 *    ├──────────────────────────────────────┤
 *    │ Caption                       3 / 7  │
 *    ├──────────────────────────────────────┤
 *    │ [thumb] [thumb] [thumb] [thumb] ...  │
 *    ├──────────────────────────────────────┤
 *    │ ← / → to navigate · ESC to close     │  (no upload button)
 *    └──────────────────────────────────────┘
 *
 *  Keyboard: ← / → navigate, ESC closes.
 */
import React, { useState, useEffect, useCallback } from 'react';
import { useAreaPhotos } from '../hooks/useAreaPhotos';
import PhotoUploadDialog from './PhotoUploadDialog';
import './PhotoCarouselModal.css';

export default function PhotoCarouselModal({ area, onClose }) {
  const { photos, loading, readOnly, addPhoto, deletePhoto, setAsMain, updateCaption } =
    useAreaPhotos(area.area_id, area);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editCaption, setEditCaption] = useState('');

  // Reset to 0 when area changes
  useEffect(() => { setCurrentIndex(0); }, [area.area_id]);

  // Keep index valid as photos array changes
  useEffect(() => {
    if (photos.length === 0) {
      setCurrentIndex(0);
    } else if (currentIndex >= photos.length) {
      setCurrentIndex(photos.length - 1);
    }
  }, [photos.length, currentIndex]);

  const next = useCallback(() => {
    setCurrentIndex((i) => (photos.length === 0 ? 0 : (i + 1) % photos.length));
  }, [photos.length]);

  const prev = useCallback(() => {
    setCurrentIndex((i) =>
      photos.length === 0 ? 0 : (i - 1 + photos.length) % photos.length
    );
  }, [photos.length]);

  useEffect(() => {
    const handler = (e) => {
      if (uploadOpen || editingId) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        if (fullscreen) setFullscreen(false);
        else onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prev();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [next, prev, onClose, fullscreen, uploadOpen, editingId]);

  const onBackdropClick = (e) => {
    if (e.target === e.currentTarget) onClose();
  };

  const startEdit = (photo) => {
    if (readOnly) return;
    setEditingId(photo.id);
    setEditCaption(photo.caption || '');
  };
  const saveEdit = async () => {
    if (readOnly) { setEditingId(null); return; }
    if (editingId) await updateCaption(editingId, editCaption);
    setEditingId(null);
  };

  const handleDelete = (photoId) => {
    if (readOnly) return;
    if (window.confirm('Delete this photo? This cannot be undone.')) {
      deletePhoto(photoId);
    }
  };

  const current = photos[currentIndex];

  return (
    <>
      <div className="pcm-backdrop" onClick={onBackdropClick}>
        <div className="pcm-card" onClick={(e) => e.stopPropagation()}>
          <button className="pcm-close" onClick={onClose} aria-label="Close">×</button>

          <div className="pcm-header">
            <div className="pcm-title">{area.label}</div>
            {area.description && <div className="pcm-subtitle">{area.description}</div>}
          </div>

          {loading ? (
            <div className="pcm-empty">
              <div className="pcm-empty-text">Loading photos…</div>
            </div>
          ) : photos.length === 0 ? (
            <div className="pcm-empty">
              <div className="pcm-empty-icon">📷</div>
              <div className="pcm-empty-text">No photos yet for this area.</div>
              {!readOnly && (
                <button
                  className="pcm-add-btn pcm-add-empty"
                  onClick={() => setUploadOpen(true)}
                >
                  + Add First Photo
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="pcm-main">
                {photos.length > 1 && (
                  <button className="pcm-nav pcm-prev" onClick={prev} aria-label="Previous">‹</button>
                )}
                <div
                  className="pcm-image-wrap"
                  onClick={() => setFullscreen(true)}
                  role="button"
                  aria-label="Expand to fullscreen"
                >
                  <img src={current.src} alt={current.caption || 'Photo'} className="pcm-img" />
                  <div className="pcm-zoom-hint">Click to expand</div>
                </div>
                {photos.length > 1 && (
                  <button className="pcm-nav pcm-next" onClick={next} aria-label="Next">›</button>
                )}
              </div>

              <div className="pcm-caption">
                <span className="pcm-caption-text">
                  {current.caption || <span className="pcm-caption-empty">(no caption)</span>}
                </span>
                <span className="pcm-counter">{currentIndex + 1} / {photos.length}</span>
              </div>

              <div className="pcm-thumbs">
                {photos.map((p, idx) => (
                  <div
                    key={p.id}
                    className={`pcm-thumb${idx === currentIndex ? ' active' : ''}${p.isBundled ? ' bundled' : ''}`}
                    onClick={() => setCurrentIndex(idx)}
                  >
                    <img src={p.src} alt="" />
                    {/* Per-thumbnail actions ONLY in editable (non-read-only) mode */}
                    {!readOnly && !p.isBundled && (
                      <div className="pcm-thumb-actions" onClick={(e) => e.stopPropagation()}>
                        <button title="Set as main photo" onClick={() => setAsMain(p.id)}>★</button>
                        <button title="Edit caption" onClick={() => startEdit(p)}>✎</button>
                        <button title="Delete photo" onClick={() => handleDelete(p.id)}>×</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="pcm-footer">
                <span className="pcm-hint">Use ← / → to navigate · ESC to close</span>
                {!readOnly && (
                  <button className="pcm-add-btn" onClick={() => setUploadOpen(true)}>
                    + Add Photo
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Fullscreen view */}
      {fullscreen && current && (
        <div className="pcm-fullscreen" onClick={() => setFullscreen(false)}>
          <button
            className="pcm-fs-close"
            onClick={(e) => { e.stopPropagation(); setFullscreen(false); }}
            aria-label="Exit fullscreen"
          >×</button>
          <img src={current.src} alt={current.caption || ''} />
          {current.caption && <div className="pcm-fs-caption">{current.caption}</div>}
        </div>
      )}

      {/* Edit caption dialog — only in editable mode */}
      {!readOnly && editingId && (
        <div className="pcm-edit-overlay" onClick={() => setEditingId(null)}>
          <div className="pcm-edit-card" onClick={(e) => e.stopPropagation()}>
            <div className="pcm-edit-title">Edit caption</div>
            <input
              type="text"
              value={editCaption}
              onChange={(e) => setEditCaption(e.target.value)}
              className="pcm-edit-input"
              placeholder="Add a caption…"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') saveEdit();
                if (e.key === 'Escape') setEditingId(null);
              }}
            />
            <div className="pcm-edit-buttons">
              <button onClick={() => setEditingId(null)} className="pcm-btn-secondary">Cancel</button>
              <button onClick={saveEdit} className="pcm-btn-primary">Save</button>
            </div>
          </div>
        </div>
      )}

      {/* Upload dialog — only in editable mode */}
      {!readOnly && uploadOpen && (
        <PhotoUploadDialog
          areaLabel={area.label}
          onClose={() => setUploadOpen(false)}
          onSave={async (blob, caption) => {
            await addPhoto(blob, caption);
            setUploadOpen(false);
          }}
        />
      )}
    </>
  );
}
