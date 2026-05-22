/**
 * PhotoUploadDialog — file picker → preview → caption → save.
 * Resizes image to ≤1600px before passing to onSave (the upstream stores the blob).
 */
import React, { useState, useEffect } from 'react';
import { resizeImage } from '../lib/imageResizer';
import './PhotoUploadDialog.css';

export default function PhotoUploadDialog({ areaLabel, onClose, onSave }) {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [caption, setCaption] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // Cleanup preview URL whenever it changes or component unmounts
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChange = (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    if (!f.type.startsWith('image/')) {
      setError('Please choose an image file (JPG, PNG, WebP).');
      return;
    }
    setError(null);
    setFile(f);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(f));
    if (!caption) setCaption(f.name.replace(/\.[^.]+$/, ''));
  };

  const clearFile = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    setError(null);
  };

  const handleSave = async () => {
    if (!file || saving) return;
    setSaving(true);
    setError(null);
    try {
      const resized = await resizeImage(file);
      await onSave(resized, caption.trim());
      // Parent closes the dialog on success
    } catch (err) {
      setError(err.message || 'Could not save photo.');
      setSaving(false);
    }
  };

  return (
    <div className="pud-backdrop" onClick={onClose}>
      <div className="pud-card" onClick={(e) => e.stopPropagation()}>
        <div className="pud-title">Add Photo to “{areaLabel}”</div>

        {!file ? (
          <label className="pud-drop">
            <input
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />
            <div className="pud-drop-icon">📁</div>
            <div className="pud-drop-text">Click to choose a photo</div>
            <div className="pud-drop-hint">JPG, PNG, WebP — auto-resized to ≤1600px</div>
          </label>
        ) : (
          <>
            <div className="pud-preview">
              <img src={previewUrl} alt="Preview" />
            </div>
            <label className="pud-field">
              <span>Caption (optional)</span>
              <input
                type="text"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="e.g., 12kV cable splice in vault near Mrak Hall"
                onKeyDown={(e) => { if (e.key === 'Enter' && file) handleSave(); }}
              />
            </label>
            <button type="button" className="pud-change" onClick={clearFile}>
              Choose a different photo
            </button>
          </>
        )}

        {error && <div className="pud-error">{error}</div>}

        <div className="pud-buttons">
          <button onClick={onClose} className="pud-btn-secondary" disabled={saving}>
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="pud-btn-primary"
            disabled={!file || saving}
          >
            {saving ? 'Saving…' : 'Save Photo'}
          </button>
        </div>
      </div>
    </div>
  );
}
