/**
 * Camera-badge layer: renders one small clickable badge per clickable area.
 * Badges sit ON TOP of the existing map layers (zIndexOffset) so they
 * don't conflict with the simulator's switch toggles or feeder hover behavior.
 *
 * Click handler is attached at the badge level, NOT the underlying landmark,
 * so the simulator's existing click behavior is fully preserved.
 */
import React from 'react';
import { Marker } from 'react-leaflet';
import L from 'leaflet';
import './ClickableAreaBadges.css';

const cameraIcon = L.divIcon({
  className: 'cab-icon',
  html: '<div class="cab-pin" title="View photos for this area"><span>📷</span></div>',
  iconSize: [26, 26],
  iconAnchor: [13, 13],
});

export default function ClickableAreaBadges({ areas, onAreaClick }) {
  return (
    <>
      {areas.map((area) => (
        <Marker
          key={area.area_id}
          position={area.pos}
          icon={cameraIcon}
          zIndexOffset={1000}
          eventHandlers={{
            click: (e) => {
              if (e && e.originalEvent) L.DomEvent.stopPropagation(e.originalEvent);
              onAreaClick(area.area_id);
            },
          }}
        />
      ))}
    </>
  );
}
