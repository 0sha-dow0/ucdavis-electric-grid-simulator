/**
 * Photo storage — IndexedDB wrapper backed by idb-keyval.
 * Each area_id has one key holding an array of { id, blob, caption, createdAt }.
 *
 * Bundled photos are NOT stored here — they live in /public/photos/<area_id>/
 * and are merged in by the useAreaPhotos hook.
 */
import { get, set } from 'idb-keyval';

const KEY = (areaId) => `photos:${areaId}`;

const newId = () =>
  (typeof crypto !== 'undefined' && crypto.randomUUID)
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export async function getUserPhotos(areaId) {
  const photos = await get(KEY(areaId));
  return Array.isArray(photos) ? photos : [];
}

export async function addPhoto(areaId, blob, caption) {
  const photos = await getUserPhotos(areaId);
  const photo = {
    id: newId(),
    blob,
    caption: (caption || '').trim(),
    createdAt: Date.now(),
  };
  photos.push(photo);
  await set(KEY(areaId), photos);
  return photo;
}

export async function deletePhoto(areaId, photoId) {
  const photos = await getUserPhotos(areaId);
  const filtered = photos.filter((p) => p.id !== photoId);
  await set(KEY(areaId), filtered);
  return filtered;
}

export async function setAsMain(areaId, photoId) {
  const photos = await getUserPhotos(areaId);
  const target = photos.find((p) => p.id === photoId);
  if (!target) return photos;
  const others = photos.filter((p) => p.id !== photoId);
  const reordered = [target, ...others];
  await set(KEY(areaId), reordered);
  return reordered;
}

export async function updateCaption(areaId, photoId, caption) {
  const photos = await getUserPhotos(areaId);
  const updated = photos.map((p) =>
    p.id === photoId ? { ...p, caption: (caption || '').trim() } : p
  );
  await set(KEY(areaId), updated);
  return updated;
}
