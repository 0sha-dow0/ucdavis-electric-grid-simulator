/**
 * useAreaPhotos — React hook returning the photo list for a given area.
 *
 * In normal mode (READ_ONLY=false): merges bundled + user-uploaded photos
 * from IndexedDB and exposes mutation helpers.
 *
 * In READ_ONLY mode: only loads bundled photos; mutations are no-ops; no
 * IndexedDB access at all (so users with stale uploads from a prior session
 * won't see them).
 *
 * Each returned photo has shape: { id, src, caption, isBundled }.
 */
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import * as photoStore from '../lib/photoStore';
import { READ_ONLY } from '../config/featureFlags';

const noop = async () => {};

export function useAreaPhotos(areaId, area) {
  const [userPhotos, setUserPhotos] = useState([]);
  const [loading, setLoading] = useState(!READ_ONLY);

  // Track allocated object URLs so we can revoke them on change/unmount
  const urlMapRef = useRef(new Map());

  // Load user photos from IndexedDB — skipped entirely in READ_ONLY mode
  useEffect(() => {
    if (READ_ONLY || !areaId) return;
    let cancelled = false;
    setLoading(true);
    photoStore.getUserPhotos(areaId).then((photos) => {
      if (cancelled) return;
      setUserPhotos(photos);
      setLoading(false);
    }).catch(() => {
      if (cancelled) return;
      setUserPhotos([]);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [areaId]);

  // Convert user-photo blobs to object URLs (skipped in READ_ONLY since list is empty)
  const userPhotosWithUrls = useMemo(() => {
    if (READ_ONLY) return [];
    const urlMap = urlMapRef.current;
    const seen = new Set();
    const result = userPhotos.map((p) => {
      seen.add(p.id);
      let url = urlMap.get(p.id);
      if (!url) {
        url = URL.createObjectURL(p.blob);
        urlMap.set(p.id, url);
      }
      return { id: p.id, src: url, caption: p.caption || '', isBundled: false };
    });
    for (const [id, url] of urlMap.entries()) {
      if (!seen.has(id)) {
        URL.revokeObjectURL(url);
        urlMap.delete(id);
      }
    }
    return result;
  }, [userPhotos]);

  // Cleanup on unmount
  useEffect(() => {
    const urlMap = urlMapRef.current;
    return () => {
      for (const url of urlMap.values()) URL.revokeObjectURL(url);
      urlMap.clear();
    };
  }, []);

  // Bundled photos (always loaded, both modes)
  const bundled = useMemo(() => {
    const list = (area && area.bundledPhotos) || [];
    return list.map((p, idx) => ({
      id: `bundled-${areaId}-${idx}`,
      src: p.src,
      caption: p.caption || '',
      isBundled: true,
    }));
  }, [area, areaId]);

  const photos = useMemo(
    () => [...bundled, ...userPhotosWithUrls],
    [bundled, userPhotosWithUrls]
  );

  const refresh = useCallback(async () => {
    if (READ_ONLY) return;
    setUserPhotos(await photoStore.getUserPhotos(areaId));
  }, [areaId]);

  // Mutations — no-ops in READ_ONLY mode, real implementations otherwise
  const addPhoto = useCallback(async (blob, caption) => {
    if (READ_ONLY) return;
    await photoStore.addPhoto(areaId, blob, caption);
    await refresh();
  }, [areaId, refresh]);

  const deletePhoto = useCallback(async (photoId) => {
    if (READ_ONLY) return;
    await photoStore.deletePhoto(areaId, photoId);
    await refresh();
  }, [areaId, refresh]);

  const setAsMain = useCallback(async (photoId) => {
    if (READ_ONLY) return;
    await photoStore.setAsMain(areaId, photoId);
    await refresh();
  }, [areaId, refresh]);

  const updateCaption = useCallback(async (photoId, caption) => {
    if (READ_ONLY) return;
    await photoStore.updateCaption(areaId, photoId, caption);
    await refresh();
  }, [areaId, refresh]);

  return {
    photos,
    loading,
    readOnly: READ_ONLY,
    addPhoto: READ_ONLY ? noop : addPhoto,
    deletePhoto: READ_ONLY ? noop : deletePhoto,
    setAsMain: READ_ONLY ? noop : setAsMain,
    updateCaption: READ_ONLY ? noop : updateCaption,
  };
}
