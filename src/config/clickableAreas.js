/**
 * Clickable areas for the photo carousel feature.
 *
 * To add a new clickable area:
 *   1. Append a new entry below with a unique area_id, label, [lat, lng], and type.
 *   2. (Optional) Drop bundled default images into `public/photos/<area_id>/`
 *      and list them in `bundledPhotos` as { src, caption } entries.
 *
 * Coordinates here match the FEEDERS data in App.js so the badges
 * land directly on the underlying landmarks.
 */
export const CLICKABLE_AREAS = [
  // ── Sources & substations ────────────────────────────────────────────
  {
    area_id: 'substation-main',
    label: 'Main Substation',
    type: 'substation',
    pos: [38.528701, -121.752315],
    description: '12kV main substation — primary feed for the entire campus grid.',
    bundledPhotos: [
      {
        src: `${process.env.PUBLIC_URL}/photos/substation-main/main-substation-yard.jpg`,
        caption: 'Outdoor switchgear yard — 12kV bus, disconnects, and main step-down transformer',
      },
      {
        src: `${process.env.PUBLIC_URL}/photos/substation-main/medical-center-switchgear.jpg`,
        caption: 'Indoor switchgear — technicians in arc-flash PPE racking out a feeder breaker',
      },
    ],
  },
  {
    area_id: 'substation-hsd',
    label: 'HSD Switchgear (SWG#1)',
    type: 'substation',
    pos: [38.531851, -121.767975],
    description: 'Health Sciences District switchgear — feeds the Vet Med complex.',
    bundledPhotos: [],
  },
  {
    area_id: 'solar-farm',
    label: '13 MW Solar Farm',
    type: 'source',
    pos: [38.5215, -121.7442],
    description: 'On-campus 13 MW PV array, ties into the Main Substation.',
    bundledPhotos: [
      {
        src: `${process.env.PUBLIC_URL}/photos/solar-farm/aerial-overview.jpg`,
        caption: 'Aerial view — 13 MW array set among the campus ag fields south of I-80',
      },
      {
        src: `${process.env.PUBLIC_URL}/photos/solar-farm/panels-ground-view.jpg`,
        caption: 'Ground-level view across the panel rows with the UC Davis water tower behind',
      },
    ],
  },
  {
    area_id: 'utility-intake',
    label: 'SMUD 115kV Utility Intake',
    type: 'source',
    pos: [38.5260, -121.7523],
    description: 'Utility transmission interconnect from SMUD.',
    bundledPhotos: [],
  },

  // ── Representative buildings ─────────────────────────────────────────
  {
    area_id: 'building-mondavi',
    label: 'Mondavi Center (Microgrid Site)',
    type: 'building',
    pos: [38.534660, -121.748856],
    description: 'Performing arts center, served by Feeder F4. Future microgrid site.',
    bundledPhotos: [],
  },
  {
    area_id: 'building-mrak',
    label: 'Mrak Hall',
    type: 'building',
    pos: [38.537059, -121.749172],
    description: 'Administrative building, 1000 kVA service, served by Feeder C.',
    bundledPhotos: [],
  },
  {
    area_id: 'building-mu',
    label: 'Memorial Union',
    type: 'building',
    pos: [38.542225, -121.749539],
    description: 'Student union, served by Feeder E.',
    bundledPhotos: [],
  },
  {
    area_id: 'building-vetmed',
    label: 'Vet Med Teaching Hospital',
    type: 'building',
    pos: [38.532529, -121.765310],
    description: 'Veterinary teaching hospital, served by HSD Feeder W1/X1.',
    bundledPhotos: [],
  },

  // ── Switching points ─────────────────────────────────────────────────
  {
    area_id: 'switch-a1',
    label: 'SW-A1 (Feeder A south sectionalizer)',
    type: 'switch',
    pos: [38.534492, -121.751965],
    description: 'Sectionalizing switch on Feeder A near substation exit.',
    bundledPhotos: [],
  },
  {
    area_id: 'switch-c2',
    label: 'SW-C2 (Feeder C mid sectionalizer)',
    type: 'switch',
    pos: [38.537100, -121.750337],
    description: 'Sectionalizing switch on Feeder C near Mrak Hall.',
    bundledPhotos: [],
  },
  {
    area_id: 'tie-1',
    label: 'Tie 1 — A↔C',
    type: 'tie',
    pos: [38.534495, -121.751965],
    description: 'Normally-open tie switch between Feeders A and C — closes for backfeed.',
    bundledPhotos: [],
  },
];
