import React, { useState, useCallback, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Polyline, CircleMarker, Polygon, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './App.css';

// Photo carousel feature (added in v2)
import { CLICKABLE_AREAS } from './config/clickableAreas';
import { READ_ONLY } from './config/featureFlags';
import ClickableAreaBadges from './components/ClickableAreaBadges';
import PhotoCarouselModal from './components/PhotoCarouselModal';

/* ══════════════════════════════════════════════════════════════════════
   UC DAVIS CAMPUS ELECTRIC GRID — INTERACTIVE SIMULATOR
   ──────────────────────────────────────────────────────────────────────
   Data sources:
   - Feeder paths:          UCD_Distribution_System.kmz (real GIS traces)
   - Substation polygons:   UCD_Distribution_System.kmz
   - Building coords:       UC Davis Building Footprints GeoJSON (centroids)
   - Topology reference:    2026_Campus_SLD_TWP.pdf
   ══════════════════════════════════════════════════════════════════════ */

const CAMPUS_CENTER = [38.5360, -121.7540];
const DEFAULT_ZOOM = 16;
const FAULT_GIF_DURATION_MS = 4000;

// Source marker locations
const SOLAR   = { label: '13 MW Solar Farm', pos: [38.5215, -121.7442] };
const UTILITY = { label: 'SMUD 115kV Transmission', pos: [38.5260, -121.7523] };

// Source-to-substation lines (representational, not from KMZ)
const SOLAR_LINE   = [ [38.521528,-121.744221], [38.524500,-121.748700], [38.528000,-121.751200], [38.528932,-121.752256] ];
const UTILITY_LINE = [ [38.5260,-121.7523], [38.528701,-121.752315] ];
// Bulk Main Sub → HSD Switchgear (from S1 HSD Bulk in KMZ)
const BULK_TO_HSD  = [ [38.528826,-121.752374], [38.530000,-121.755000], [38.531000,-121.760000], [38.531881,-121.767956] ];

// Substation polygons — real vertices from KMZ
const MAIN_SUB_POLYGON = [
  [38.529050,-121.752987],[38.527821,-121.753001],
  [38.527976,-121.752080],[38.529610,-121.750520],[38.529050,-121.752987]
];
const HSD_SUB_POLYGON = [
  [38.531793,-121.768052],[38.531796,-121.767839],
  [38.531931,-121.767865],[38.531941,-121.768067],[38.531793,-121.768052]
];

/* ══════════════════════════════════════════════════════════════════════
   FEEDERS — Every path[] below is REAL GPS from UC Davis GIS.
   Switches placed at ~25/50/75% along each feeder.
   Buildings tapped at their computed nearest path point.
   ══════════════════════════════════════════════════════════════════════ */
const FEEDERS = [
  {
    id: 'feederA', label: 'Feeder A — 12kV Trunk', color: '#9c27b0',
    description: 'Central trunk (core corridor)',
    path: [
      [38.529130,-121.751440],[38.529412,-121.751470],[38.530724,-121.751891],
      [38.532104,-121.751925],[38.533580,-121.751914],[38.533760,-121.751873],
      [38.534492,-121.751965],[38.534484,-121.751970],[38.534504,-121.752745],
      [38.534367,-121.753932],[38.534347,-121.755249],[38.535685,-121.755276],
      [38.536201,-121.755397],[38.536418,-121.754376],[38.536616,-121.753131],
      [38.536232,-121.755422],[38.537457,-121.755733],[38.538473,-121.756010],
      [38.538972,-121.756115],[38.538955,-121.754464],[38.539180,-121.755013],
      [38.539193,-121.755016],[38.539463,-121.755070],[38.540398,-121.755358],
      [38.540991,-121.755905]
    ],
    switches: [
      { id:'swA1', pathIdx:6,  label:'SW-A1' },
      { id:'swA2', pathIdx:12, label:'SW-A2' },
      { id:'swA3', pathIdx:18, label:'SW-A3' }
    ],
    buildings: [
      { id:'b1',  label:'Academic Surge',   kva:'500kVA',  pos:[38.535360,-121.752888], tapIdx:8  },
      { id:'b2',  label:'Giedt Hall',       kva:'400kVA',  pos:[38.537734,-121.755454], tapIdx:16 },
      { id:'b3',  label:'Surge II',         kva:'500kVA',  pos:[38.538737,-121.754717], tapIdx:19 },
      { id:'b4',  label:'Briggs Hall',      kva:'1000kVA', pos:[38.540206,-121.756150], tapIdx:23 },
      { id:'b5',  label:'Haring Hall',      kva:'750kVA',  pos:[38.539873,-121.753588], tapIdx:19 },
      { id:'b6',  label:'Storer Hall',      kva:'500kVA',  pos:[38.540851,-121.754439], tapIdx:23 },
      { id:'b7',  label:'Hutchison Hall',   kva:'750kVA',  pos:[38.541025,-121.753670], tapIdx:23 },
      { id:'b8',  label:'Hoagland Hall',    kva:'600kVA',  pos:[38.542100,-121.754447], tapIdx:24 }
    ]
  },
  {
    id: 'feederB', label: 'Feeder B — 12kV Loop', color: '#2e7d32',
    description: 'West-central loop (engineering)',
    path: [
      [38.529124,-121.751425],[38.529405,-121.751460],[38.530719,-121.751881],
      [38.532126,-121.751950],[38.533578,-121.751919],[38.533754,-121.751869],
      [38.533932,-121.751922],[38.534495,-121.751961],[38.534498,-121.752763],
      [38.534348,-121.753922],[38.534332,-121.755268],[38.534359,-121.757005],
      [38.534370,-121.758673],[38.534338,-121.755263],[38.535689,-121.755286],
      [38.536203,-121.755410],[38.537474,-121.755747],[38.537496,-121.757228]
    ],
    switches: [
      { id:'swB1', pathIdx:4,  label:'SW-B1' },
      { id:'swB2', pathIdx:9,  label:'SW-B2' },
      { id:'swB3', pathIdx:13, label:'SW-B3' }
    ],
    buildings: [
      { id:'b9',  label:'Bainer Hall',  kva:'600kVA', pos:[38.537415,-121.753284], tapIdx:16 },
      { id:'b10', label:'Kemper Hall',  kva:'500kVA', pos:[38.537106,-121.754880], tapIdx:16 }
    ]
  },
  {
    id: 'feederC', label: 'Feeder C — East Academic', color: '#e65100',
    description: 'East academic (Mrak / Shields)',
    path: [
      [38.529418,-121.751419],[38.530723,-121.751815],[38.533547,-121.751884],
      [38.533760,-121.751842],[38.534498,-121.751964],[38.535155,-121.750316],
      [38.536061,-121.750580],[38.536711,-121.750710],[38.537100,-121.750337],
      [38.537327,-121.749887],[38.537789,-121.749344],[38.538979,-121.749763],
      [38.539164,-121.748736],[38.539327,-121.747708],[38.539487,-121.747344],
      [38.539998,-121.747894]
    ],
    switches: [
      { id:'swC1', pathIdx:4,  label:'SW-C1' },
      { id:'swC2', pathIdx:8,  label:'SW-C2' },
      { id:'swC3', pathIdx:12, label:'SW-C3' }
    ],
    buildings: [
      { id:'b11', label:'Shields Library',      kva:'500kVA', pos:[38.539924,-121.749296], tapIdx:12 },
      { id:'b12', label:'King Hall',            kva:'500kVA', pos:[38.536028,-121.749655], tapIdx:6  },
      { id:'b13', label:'Mrak Hall',            kva:'1000kVA',pos:[38.537059,-121.749172], tapIdx:9  },
      { id:'b14', label:'Walker Hall',          kva:'400kVA', pos:[38.539673,-121.750831], tapIdx:11 },
      { id:'b15', label:'Hart Hall',            kva:'500kVA', pos:[38.540704,-121.750901], tapIdx:11 },
      { id:'b16', label:'Wellman Hall',         kva:'750kVA', pos:[38.541359,-121.751392], tapIdx:11 },
      { id:'b17', label:'Earth & Physical Sci', kva:'750kVA', pos:[38.535188,-121.751569], tapIdx:4  },
      { id:'b18', label:'Physics Building',     kva:'600kVA', pos:[38.536607,-121.751326], tapIdx:7  },
      { id:'b19', label:'Chemistry',            kva:'800kVA', pos:[38.538254,-121.751058], tapIdx:11 },
      { id:'b20', label:'Roessler Hall',        kva:'500kVA', pos:[38.537029,-121.751815], tapIdx:7  },
      { id:'b21', label:'Everson Hall',         kva:'500kVA', pos:[38.538334,-121.750083], tapIdx:11 },
      { id:'b22', label:'Silo',                 kva:'300kVA', pos:[38.538828,-121.752941], tapIdx:11 }
    ]
  },
  {
    id: 'feederE', label: 'Feeder E — Core/North', color: '#c62828',
    description: 'Core campus & north reach',
    path: [
      [38.528909,-121.751456],[38.528819,-121.751520],[38.529058,-121.751936],
      [38.529424,-121.751420],[38.530734,-121.751857],[38.532122,-121.751936],
      [38.533581,-121.751914],[38.533766,-121.751843],[38.534488,-121.751944],
      [38.535151,-121.750300],[38.536062,-121.750567],[38.536707,-121.750695],
      [38.537098,-121.750333],[38.537323,-121.749874],[38.537782,-121.749338],
      [38.538985,-121.749764],[38.539000,-121.750833],[38.539005,-121.751876],
      [38.539996,-121.752146],[38.540761,-121.752370],[38.541508,-121.752575],
      [38.542341,-121.752811],[38.543047,-121.753038],[38.543519,-121.752772]
    ],
    switches: [
      { id:'swE1', pathIdx:6,  label:'SW-E1' },
      { id:'swE2', pathIdx:12, label:'SW-E2' },
      { id:'swE3', pathIdx:18, label:'SW-E3' }
    ],
    buildings: [
      { id:'b23', label:'Memorial Union', kva:'750kVA', pos:[38.542225,-121.749539], tapIdx:20 },
      { id:'b24', label:'Freeborn Hall',  kva:'400kVA', pos:[38.542595,-121.750230], tapIdx:21 },
      { id:'b25', label:'Hunt Hall',      kva:'500kVA', pos:[38.543531,-121.750789], tapIdx:23 },
      { id:'b26', label:'Wickson Hall',   kva:'500kVA', pos:[38.542043,-121.751686], tapIdx:20 },
      { id:'b27', label:'Cruess Hall',    kva:'600kVA', pos:[38.543312,-121.753904], tapIdx:22 },
      { id:'b28', label:'Asmundson Hall', kva:'400kVA', pos:[38.541797,-121.753292], tapIdx:20 },
      { id:'b29', label:'Primero Grove',  kva:'350kVA', pos:[38.545440,-121.755211], tapIdx:23 }
    ]
  },
  {
    id: 'feederF', label: 'Feeder F4 — East Edge', color: '#4527a0',
    description: 'East edge (Mondavi / Gallagher)',
    path: [
      [38.529013,-121.751668],[38.529252,-121.752244],[38.528645,-121.754581],
      [38.528283,-121.755719],[38.527863,-121.757026],[38.529428,-121.757011],
      [38.530557,-121.756785],[38.531140,-121.756512],[38.531537,-121.754731],
      [38.532357,-121.753212],[38.533052,-121.751608],[38.533370,-121.750584],
      [38.533678,-121.749884],[38.533732,-121.748795],[38.533941,-121.747560],
      [38.534273,-121.746366],[38.535240,-121.745411],[38.536100,-121.745309],
      [38.537045,-121.746010]
    ],
    switches: [
      { id:'swF1', pathIdx:4,  label:'SW-F1' },
      { id:'swF2', pathIdx:9,  label:'SW-F2' },
      { id:'swF3', pathIdx:14, label:'SW-F3' }
    ],
    buildings: [
      { id:'b30', label:'Gallagher Hall', kva:'500kVA', pos:[38.534881,-121.747272], tapIdx:15 },
      { id:'b31', label:'Mondavi Center', kva:'750kVA', pos:[38.534660,-121.748856], tapIdx:13 },
      { id:'b32', label:'Sproul Hall',    kva:'500kVA', pos:[38.540074,-121.747054], tapIdx:18 },
      { id:'b33', label:'Olson Hall',     kva:'400kVA', pos:[38.540035,-121.747624], tapIdx:18 }
    ]
  },
  {
    id: 'feederG', label: 'Feeder G104 — South Campus', color: '#1565c0',
    description: 'South campus (athletics / housing)',
    path: [
      [38.528926,-121.751472],[38.528843,-121.751533],[38.529055,-121.751909],
      [38.529388,-121.751453],[38.529179,-121.751010],[38.528613,-121.751458],
      [38.527855,-121.752141],[38.527195,-121.752716],[38.527169,-121.757270],
      [38.526613,-121.757158],[38.526394,-121.757060],[38.522179,-121.757088],
      [38.521939,-121.757381],[38.521644,-121.757046],[38.520059,-121.757015],
      [38.520102,-121.752341],[38.523077,-121.752356],[38.526654,-121.752366],
      [38.527525,-121.751483],[38.527847,-121.752124],[38.528605,-121.751499],
      [38.528941,-121.752120],[38.528794,-121.752379],[38.524274,-121.757174],
      [38.524293,-121.762141]
    ],
    switches: [
      { id:'swG1', pathIdx:6,  label:'SW-G1' },
      { id:'swG2', pathIdx:12, label:'SW-G2' },
      { id:'swG3', pathIdx:18, label:'SW-G3' }
    ],
    buildings: []  // no major buildings in our dataset south of campus
  },
  {
    id: 'feederHSD', label: 'HSD Feeder W1/X1', color: '#00695c',
    description: 'Health Sciences District (West Campus)',
    path: [
      [38.531941,-121.767938],[38.532108,-121.766648],[38.531791,-121.765976],
      [38.531199,-121.766203],[38.530143,-121.766213],[38.531791,-121.765911],
      [38.531779,-121.765254],[38.531822,-121.764072],[38.532119,-121.766618],
      [38.532495,-121.766015],[38.532143,-121.766658],[38.531996,-121.767988],
      [38.531899,-121.767993]
    ],
    switches: [
      { id:'swHSD1', pathIdx:3, label:'SW-HSD1' },
      { id:'swHSD2', pathIdx:9, label:'SW-HSD2' }
    ],
    buildings: [
      { id:'b34', label:'Vet Med Teaching Hospital', kva:'1000kVA', pos:[38.532529,-121.765310], tapIdx:9 },
      { id:'b35', label:'Valley Hall',               kva:'750kVA',  pos:[38.532797,-121.763748], tapIdx:7 },
      { id:'b36', label:'Thurman Lab',               kva:'500kVA',  pos:[38.532788,-121.766243], tapIdx:9 },
      { id:'b37', label:'Genome Center',             kva:'600kVA',  pos:[38.535099,-121.765083], tapIdx:9 }
    ]
  }
];

// Tie switches — at real GIS junction points where distant feeder sections converge
const TIE_LINES = [
  { id:'tie1', from:'feederA', fromIdx:6,  to:'feederC', toIdx:4,  switchId:'tie1Sw', label:'Tie 1 — A↔C' },
  { id:'tie2', from:'feederB', fromIdx:7,  to:'feederE', toIdx:12, switchId:'tie2Sw', label:'Tie 2 — B↔E' },
  { id:'tie3', from:'feederC', fromIdx:12, to:'feederE', toIdx:18, switchId:'tie3Sw', label:'Tie 3 — C↔E north' }
];

/* ══════════════════════════════════════════════════════════════════════
   ANIMATED FLOW LAYER — SVG dots flowing along live portions of feeders
   ══════════════════════════════════════════════════════════════════════ */
function FlowAnimationLayer({ feeders, tieLines, state, fdrOn, solarLine, utilityLine, bulkLine }) {
  const map = useMap();
  const [zoomLevel, setZoomLevel] = useState(() => map.getZoom());
  const [isZooming, setIsZooming] = useState(false);
  const [, setTick] = useState(0);

  useEffect(() => {
    const reposition = () => setTick(t => t + 1);
    const onZoomStart = () => setIsZooming(true);
    const onZoomEnd = () => {
      setZoomLevel(map.getZoom());
      setIsZooming(false);
      setTick(t => t + 1);
    };
    const onMoveEnd = () => setTick(t => t + 1);
    map.on('move', reposition);
    map.on('zoomstart', onZoomStart);
    map.on('zoomend', onZoomEnd);
    map.on('moveend', onMoveEnd);
    map.on('viewreset', onZoomEnd);
    return () => {
      map.off('move', reposition);
      map.off('zoomstart', onZoomStart);
      map.off('zoomend', onZoomEnd);
      map.off('moveend', onMoveEnd);
      map.off('viewreset', onZoomEnd);
    };
  }, [map]);

  const toPixels = (path) => path.map(p => {
    const pt = map.latLngToContainerPoint(L.latLng(p[0], p[1]));
    return [pt.x, pt.y];
  });
  const buildPath = (pts) => pts.length ? pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]},${p[1]}`).join(' ') : '';
  const size = map.getSize();

  return (
    <svg
      style={{
        position: 'absolute', left: 0, top: 0,
        width: size.x, height: size.y,
        pointerEvents: 'none', zIndex: 401,
        opacity: isZooming ? 0 : 1,
        transition: isZooming ? 'none' : 'opacity 0.15s ease-in',
      }}
    >
      <defs>
        <filter id="dotGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.5" result="blur"/>
          <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
        <filter id="faultGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" result="blur"/>
          <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>

      {/* Solar feed */}
      {state.solarBreaker && (() => {
        const pts = toPixels(solarLine);
        const d = buildPath(pts);
        const id = 'flow-solar';
        return (
          <g key={`solar-flow-${zoomLevel}`}>
            <path id={id} d={d} fill="none" stroke="none"/>
            {[0,1,2].map(i => (
              <circle key={i} r="5" fill="#f9a825" filter="url(#dotGlow)">
                <animateMotion dur="3s" repeatCount="indefinite" begin={`${i}s`}>
                  <mpath href={`#${id}`}/>
                </animateMotion>
              </circle>
            ))}
          </g>
        );
      })()}

      {/* Utility feed */}
      {state.mainBreaker && (() => {
        const pts = toPixels(utilityLine);
        const d = buildPath(pts);
        const id = 'flow-util';
        return (
          <g key={`util-flow-${zoomLevel}`}>
            <path id={id} d={d} fill="none" stroke="none"/>
            {[0,1,2].map(i => (
              <circle key={i} r="5" fill="#1565c0" filter="url(#dotGlow)">
                <animateMotion dur="2s" repeatCount="indefinite" begin={`${i*0.66}s`}>
                  <mpath href={`#${id}`}/>
                </animateMotion>
              </circle>
            ))}
          </g>
        );
      })()}

      {/* Bulk to HSD */}
      {(state.mainBreaker || state.solarBreaker) && (() => {
        const pts = toPixels(bulkLine);
        const d = buildPath(pts);
        const id = 'flow-bulk';
        return (
          <g key={`bulk-${zoomLevel}`}>
            <path id={id} d={d} fill="none" stroke="none"/>
            {[0,1,2,3].map(i => (
              <circle key={i} r="4" fill="#00695c" filter="url(#dotGlow)" opacity="0.85">
                <animateMotion dur="3s" repeatCount="indefinite" begin={`${i*0.75}s`}>
                  <mpath href={`#${id}`}/>
                </animateMotion>
              </circle>
            ))}
          </g>
        );
      })()}

      {/* Feeder flows — one continuous animation per live path */}
      {feeders.map(f => {
        if (state.tripped.includes(f.id)) return null;
        const faulted = state.faultLocation === f.id;

        const getLivePath = () => {
          if (sectionEnergized(f.id, 0, state)) {
            const pts = [f.path[0]];
            let lastLive = 0;
            for (let i = 0; i < f.switches.length; i++) {
              const sw = f.switches[i];
              const prev = i === 0 ? 0 : f.switches[i-1].pathIdx;
              for (let p = prev + 1; p <= sw.pathIdx; p++) pts.push(f.path[p]);
              if (!state[sw.id]) break;
              lastLive = i + 1;
            }
            if (lastLive === f.switches.length) {
              const lastSwIdx = f.switches[f.switches.length-1]?.pathIdx ?? 0;
              for (let p = lastSwIdx + 1; p < f.path.length; p++) pts.push(f.path[p]);
            }
            return pts.length > 1 ? pts : null;
          }
          // Backfeed via tie switch
          for (const t of TIE_LINES) {
            if (!state[t.switchId]) continue;
            let entryIdx, otherFeeder, otherIdx;
            if (t.from === f.id) { entryIdx = t.fromIdx; otherFeeder = t.to; otherIdx = t.toIdx; }
            else if (t.to === f.id) { entryIdx = t.toIdx; otherFeeder = t.from; otherIdx = t.fromIdx; }
            else continue;
            const entrySection = sectionOf(f, entryIdx);
            if (!sectionEnergized(f.id, entrySection, state)) continue;
            const otherF = FEEDERS.find(x => x.id === otherFeeder);
            if (!otherF || !sectionEnergized(otherFeeder, sectionOf(otherF, otherIdx), state)) continue;
            const pts = [f.path[entryIdx]];
            for (let p = entryIdx + 1; p < f.path.length; p++) {
              pts.push(f.path[p]);
              const nextSw = f.switches.find(sw => sw.pathIdx === p);
              if (nextSw && !state[nextSw.id]) break;
            }
            return pts.length > 1 ? pts : null;
          }
          return null;
        };

        const livePath = getLivePath();
        if (!livePath && !faulted) return null;
        const pathToUse = faulted ? f.path : livePath;
        if (!pathToUse || pathToUse.length < 2) return null;

        const pts = toPixels(pathToUse);
        const d = buildPath(pts);
        const pathId = `flow-${f.id}`;
        const numDots = faulted ? 8 : Math.max(3, Math.min(8, pathToUse.length));
        const dur = faulted ? 0.6 : Math.max(2, pathToUse.length * 0.35);

        return (
          <g key={`${f.id}-${zoomLevel}`}>
            <path id={pathId} d={d} fill="none" stroke="none"/>
            {Array.from({length: numDots}).map((_, i) => (
              <circle key={i}
                r={faulted ? 4 : 4.5}
                fill={faulted ? '#ff1744' : f.color}
                filter={faulted ? 'url(#faultGlow)' : 'url(#dotGlow)'}
                opacity={faulted ? 0.95 : 0.9}
              >
                <animateMotion dur={`${dur}s`} repeatCount="indefinite" begin={`${(i*dur)/numDots}s`}>
                  <mpath href={`#${pathId}`}/>
                </animateMotion>
              </circle>
            ))}

            {/* Building tap flows */}
            {f.buildings.map(b => {
              const bIsOn = bOn(b.id, state);
              const bIsFault = bFlt(b.id, state);
              if (!bIsOn && !bIsFault) return null;
              const tapLL = f.path[Math.min(b.tapIdx, f.path.length - 1)];
              const tapPt = map.latLngToContainerPoint(L.latLng(tapLL[0], tapLL[1]));
              const bldPt = map.latLngToContainerPoint(L.latLng(b.pos[0], b.pos[1]));
              const tapD = `M${tapPt.x},${tapPt.y} L${bldPt.x},${bldPt.y}`;
              const tapId = `tap-${b.id}-${zoomLevel}`;
              return (
                <g key={`${b.id}-${zoomLevel}`}>
                  <path id={tapId} d={tapD} fill="none" stroke="none"/>
                  <circle r={bIsFault ? 3.5 : 3} fill={bIsFault ? '#ff1744' : '#e65100'}
                          filter="url(#dotGlow)" opacity="0.85">
                    <animateMotion dur={bIsFault ? '0.5s' : '1.8s'} repeatCount="indefinite">
                      <mpath href={`#${tapId}`}/>
                    </animateMotion>
                  </circle>
                </g>
              );
            })}
          </g>
        );
      })}

      {/* Tie flows */}
      {tieLines.map(t => {
        if (!state[t.switchId]) return null;
        const fF = feeders.find(f => f.id === t.from);
        const fT = feeders.find(f => f.id === t.to);
        if (!fF || !fT) return null;
        const p1 = fF.path[Math.min(t.fromIdx, fF.path.length - 1)];
        const p2 = fT.path[Math.min(t.toIdx, fT.path.length - 1)];
        const fromOn = fdrOn(t.from, state);
        const toOn = fdrOn(t.to, state);
        if (!fromOn && !toOn) return null;
        const src = fromOn ? [p1, p2] : [p2, p1];
        const pts = [map.latLngToContainerPoint(L.latLng(src[0][0], src[0][1])),
                     map.latLngToContainerPoint(L.latLng(src[1][0], src[1][1]))];
        const d = `M${pts[0].x},${pts[0].y} L${pts[1].x},${pts[1].y}`;
        const id = `flow-${t.id}-${zoomLevel}`;
        return (
          <g key={`${t.id}-${zoomLevel}`}>
            <path id={id} d={d} fill="none" stroke="none"/>
            {[0,1].map(i => (
              <circle key={i} r="4" fill="#2e7d32" filter="url(#dotGlow)" opacity="0.9">
                <animateMotion dur="1.8s" repeatCount="indefinite" begin={`${i*0.9}s`}>
                  <mpath href={`#${id}`}/>
                </animateMotion>
              </circle>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

/* ══════════════════════════════════════════════════════════════════════
   SWITCHING / ENERGIZATION LOGIC
   ══════════════════════════════════════════════════════════════════════ */
const INIT = (() => {
  const s = {
    mainBreaker: true, solarBreaker: true,
    tie1Sw: false, tie2Sw: false, tie3Sw: false,
    faultLocation: null, tripped: [],
  };
  FEEDERS.forEach(f => f.switches.forEach(sw => { s[sw.id] = true; }));
  return s;
})();

function hasUpstreamPower(st) { return st.mainBreaker || st.solarBreaker; }

function sectionOf(feeder, tapIdx) {
  let section = 0;
  for (const sw of feeder.switches) {
    if (tapIdx > sw.pathIdx) section++;
    else break;
  }
  return section;
}

function sectionEnergizedDirect(feeder, section, st) {
  if (!hasUpstreamPower(st)) return false;
  if (st.tripped.includes(feeder.id)) return false;
  for (let i = 0; i < section; i++) {
    if (!st[feeder.switches[i].id]) return false;
  }
  return true;
}

function sectionEnergized(feederId, section, st, visited = new Set()) {
  const key = `${feederId}:${section}`;
  if (visited.has(key)) return false;
  visited.add(key);
  const feeder = FEEDERS.find(f => f.id === feederId);
  if (!feeder) return false;
  if (sectionEnergizedDirect(feeder, section, st)) return true;
  for (const t of TIE_LINES) {
    if (!st[t.switchId]) continue;
    let otherFeeder, otherIdx, thisIdx;
    if (t.from === feederId) { otherFeeder = t.to; otherIdx = t.toIdx; thisIdx = t.fromIdx; }
    else if (t.to === feederId) { otherFeeder = t.from; otherIdx = t.fromIdx; thisIdx = t.toIdx; }
    else continue;
    const thisSection = sectionOf(feeder, thisIdx);
    if (thisSection !== section) {
      const lo = Math.min(thisSection, section);
      const hi = Math.max(thisSection, section);
      let allClosed = true;
      for (let i = lo; i < hi; i++) {
        if (!st[feeder.switches[i].id]) { allClosed = false; break; }
      }
      if (!allClosed) continue;
    }
    const otherF = FEEDERS.find(f => f.id === otherFeeder);
    if (!otherF) continue;
    const otherSection = sectionOf(otherF, otherIdx);
    if (sectionEnergized(otherFeeder, otherSection, st, visited)) return true;
  }
  return false;
}

function fdrOn(fid, st) {
  const f = FEEDERS.find(x => x.id === fid);
  if (!f) return false;
  for (let s = 0; s <= f.switches.length; s++) {
    if (sectionEnergized(fid, s, st)) return true;
  }
  return false;
}

function bOn(bid, st) {
  for (const f of FEEDERS) {
    const bld = f.buildings.find(b => b.id === bid);
    if (!bld) continue;
    if (st.faultLocation === f.id) return false;
    const section = sectionOf(f, bld.tapIdx);
    return sectionEnergized(f.id, section, st);
  }
  return false;
}

function bFlt(bid, st) {
  for (const f of FEEDERS) {
    if (f.buildings.find(b => b.id === bid) && st.faultLocation === f.id && !st.tripped.includes(f.id)) return true;
  }
  return false;
}

function pointToSegmentDistance(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx*dx + dy*dy;
  if (len2 === 0) { const ex = p.x - a.x, ey = p.y - a.y; return Math.sqrt(ex*ex + ey*ey); }
  let t = ((p.x - a.x)*dx + (p.y - a.y)*dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = a.x + t*dx, cy = a.y + t*dy;
  const ex = p.x - cx, ey = p.y - cy;
  return Math.sqrt(ex*ex + ey*ey);
}

/* ══════════════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ══════════════════════════════════════════════════════════════════════ */
function App() {
  const [st, setSt] = useState(INIT);
  const [faultMode, setFaultMode] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [dragPos, setDragPos] = useState({ x: 0, y: 0 });
  const [hoverFeeder, setHoverFeeder] = useState(null);
  const [faultGifVisible, setFaultGifVisible] = useState(false);
  const [showHelp, setShowHelp] = useState(true);
  const [mapStyle, setMapStyle] = useState('street');
  const [openAreaId, setOpenAreaId] = useState(null);  // photo carousel: which area is open
  const mapRef = useRef(null);

  const toggle = useCallback((sw) => setSt(s => ({ ...s, [sw]: !s[sw] })), []);

  const triggerFault = useCallback((fid) => {
    setSt(s => s.faultLocation ? s : { ...s, faultLocation: fid });
    setFaultGifVisible(true);   // GIF slides in immediately
    setTimeout(() => {
      setSt(s => s.faultLocation ? { ...s, tripped: [...s.tripped, s.faultLocation] } : s);
      setFaultGifVisible(false); // GIF fades out as the breaker trips
    }, FAULT_GIF_DURATION_MS);
    setFaultMode(false);
  }, []);

  const reset = useCallback(() => {
    setSt(s => ({ ...s, faultLocation: null, tripped: [] }));
    setFaultGifVisible(false);
  }, []);

  const findNearestFeeder = useCallback((clientX, clientY) => {
    const map = mapRef.current;
    if (!map) return null;
    const rect = map.getContainer().getBoundingClientRect();
    const px = { x: clientX - rect.left, y: clientY - rect.top };
    if (px.x < 0 || px.y < 0 || px.x > rect.width || px.y > rect.height) return null;
    let bestId = null, bestDist = Infinity;
    const THRESHOLD = 40;
    for (const f of FEEDERS) {
      if (!fdrOn(f.id, st) || st.tripped.includes(f.id)) continue;
      for (let i = 0; i < f.path.length - 1; i++) {
        const a = map.latLngToContainerPoint(L.latLng(f.path[i][0], f.path[i][1]));
        const b = map.latLngToContainerPoint(L.latLng(f.path[i+1][0], f.path[i+1][1]));
        const d = pointToSegmentDistance(px, a, b);
        if (d < bestDist) { bestDist = d; bestId = f.id; }
      }
    }
    return bestDist <= THRESHOLD ? bestId : null;
  }, [st]);

  const onDragStart = useCallback((e) => {
    if (st.faultLocation) return;
    e.preventDefault();
    setDragging(true);
    const p = e.touches ? e.touches[0] : e;
    setDragPos({ x: p.clientX, y: p.clientY });
  }, [st.faultLocation]);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e) => {
      const p = e.touches ? e.touches[0] : e;
      setDragPos({ x: p.clientX, y: p.clientY });
      setHoverFeeder(findNearestFeeder(p.clientX, p.clientY));
    };
    const onUp = (e) => {
      const p = e.changedTouches ? e.changedTouches[0] : e;
      const fid = findNearestFeeder(p.clientX, p.clientY);
      setDragging(false);
      setHoverFeeder(null);
      if (fid) triggerFault(fid);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
    };
  }, [dragging, findNearestFeeder, triggerFault]);

  const anyOn = st.mainBreaker || st.solarBreaker;
  const tileUrl = mapStyle === 'satellite'
    ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
    : mapStyle === 'topo' ? 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png'
    : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

  return (
    <div className="app-container">
      <div className="panel header-panel">
        <div className="header-row">
          <div className="ucd-shield">⚡</div>
          <div>
            <div className="header-title">UC DAVIS</div>
            <div className="header-sub">Campus Electric Grid — Interactive Simulator</div>
          </div>
        </div>
      </div>

      <div className="panel map-style-panel">
        {['street', 'satellite', 'topo'].map(s => (
          <button key={s} className={`style-btn ${mapStyle === s ? 'active' : ''}`} onClick={() => setMapStyle(s)}>
            {s === 'street' ? 'Street' : s === 'satellite' ? 'Satellite' : 'Terrain'}
          </button>
        ))}
      </div>

      <div className="panel status-panel">
        <div className="panel-label">SYSTEM STATUS</div>
        {[
          { l: 'Utility Feed', ok: st.mainBreaker },
          { l: 'Solar Farm', ok: st.solarBreaker },
          ...FEEDERS.map(f => ({ l: f.label.split('—')[0].trim(), ok: fdrOn(f.id, st), color: f.color }))
        ].map(item => (
          <div key={item.l} className="status-row">
            <div className="status-dot" style={{
              background: item.ok ? '#2e7d32' : '#d50000',
              boxShadow: `0 0 4px ${item.ok ? '#2e7d3266' : '#d5000066'}`
            }}/>
            <span style={{ color: item.color || '#333' }}>{item.l}</span>
            <span className={`status-badge ${item.ok ? 'on' : 'off'}`}>{item.ok ? 'ON' : 'OFF'}</span>
          </div>
        ))}
        {st.faultLocation && (
          <div className="fault-alert">
            ⚡ FAULT: {FEEDERS.find(f => f.id === st.faultLocation)?.label.split('—')[0].trim()}
          </div>
        )}
      </div>

      <div className="panel controls-panel">
        <span className="controls-label">CONTROLS</span>
        <button className={`ctrl-btn main-brk ${st.mainBreaker ? 'on' : 'off'}`} onClick={() => toggle('mainBreaker')}>
          Main Breaker: {st.mainBreaker ? 'ON' : 'OFF'}
        </button>
        <button className={`ctrl-btn solar-brk ${st.solarBreaker ? 'on' : 'off'}`} onClick={() => toggle('solarBreaker')}>
          Solar: {st.solarBreaker ? 'ON' : 'OFF'}
        </button>
        <div className="ctrl-divider"/>
        <button
          className={`ctrl-btn fault-btn ${st.faultLocation ? 'disabled' : dragging ? 'dragging' : faultMode ? 'active' : ''}`}
          onMouseDown={onDragStart}
          onTouchStart={onDragStart}
          onClick={() => !st.faultLocation && !dragging && setFaultMode(!faultMode)}
          disabled={!!st.faultLocation}
        >
          {st.faultLocation ? 'FAULT ACTIVE' : dragging ? '⚡ Drop on a feeder...' : faultMode ? '⚡ Click a feeder...' : '⚡ Drag to Fault'}
        </button>
        {st.tripped.length > 0 && (
          <button className="ctrl-btn reset-btn" onClick={reset}>↻ RESET BREAKERS</button>
        )}
        <div className="ctrl-spacer"/>
        <button className="ctrl-btn help-toggle" onClick={() => setShowHelp(!showHelp)}>
          {showHelp ? 'Hide' : 'Show'} Guide
        </button>
      </div>

      {showHelp && (
        <div className="panel help-panel">
          <div className="panel-label">GUIDE</div>
          <div className="help-item">
            <span className="help-num">1</span>
            Each feeder has <b>multiple switches</b>. Opening one only kills the section <b>downstream</b> of it.
          </div>
          <div className="help-item">
            <span className="help-num">2</span>
            <b>Drag</b> the red ⚡ button onto a feeder to simulate a fault.
          </div>
          <div className="help-item">
            <span className="help-num">3</span>
            Watch <b>auto-trip</b> (~1.5s), then <b>reset</b>.
          </div>
          <div className="help-item">
            <span className="help-num">4</span>
            Open a switch, close a <b>tie switch</b> (orange) to <b>backfeed</b> from another feeder.
          </div>
          <div className="legend-section">
            <div className="legend-title">FEEDER LEGEND</div>
            {FEEDERS.map(f => (
              <div key={f.id} className="legend-row">
                <div className="legend-line" style={{ background: f.color }}/>
                <span>{f.label.split('—')[0].trim()} — {f.description}</span>
              </div>
            ))}
          </div>
          <div className="data-source">
            Data: UCD_Distribution_System.kmz · Building Footprints GeoJSON · 2026 Campus SLD
          </div>
        </div>
      )}

      <MapContainer ref={mapRef} center={CAMPUS_CENTER} zoom={DEFAULT_ZOOM} className="map-container" zoomControl={true}>
        <TileLayer url={tileUrl} maxZoom={19}/>

        <FlowAnimationLayer
          feeders={FEEDERS}
          tieLines={TIE_LINES}
          state={st}
          fdrOn={fdrOn}
          solarLine={SOLAR_LINE}
          utilityLine={UTILITY_LINE}
          bulkLine={BULK_TO_HSD}
        />

        <Polyline positions={SOLAR_LINE} pathOptions={{
          color: st.solarBreaker ? '#f9a825' : '#bdbdbd',
          weight: st.solarBreaker ? 5 : 2,
          dashArray: st.solarBreaker ? null : '10 8', opacity: 0.9
        }}/>
        <Polyline positions={UTILITY_LINE} pathOptions={{
          color: st.mainBreaker ? '#1565c0' : '#bdbdbd',
          weight: st.mainBreaker ? 6 : 2,
          dashArray: st.mainBreaker ? null : '10 8', opacity: 0.9
        }}/>
        <Polyline positions={BULK_TO_HSD} pathOptions={{
          color: anyOn ? '#00695c' : '#bdbdbd',
          weight: anyOn ? 4 : 2,
          dashArray: anyOn ? null : '10 8', opacity: 0.75
        }}>
          <Tooltip sticky className="tooltip-light">Bulk feed — Main Sub → HSD Switchgear</Tooltip>
        </Polyline>

        <Polygon positions={MAIN_SUB_POLYGON} pathOptions={{
          color: anyOn ? '#e65100' : '#bdbdbd', weight: 3,
          fillColor: anyOn ? '#fff3e0' : '#f5f5f5', fillOpacity: 0.7,
          className: anyOn ? 'substation-active' : ''
        }}>
          <Tooltip permanent direction="bottom" className="tooltip-light sub-tip">
            <b>Main Substation (12kV)</b>
          </Tooltip>
        </Polygon>
        <Polygon positions={HSD_SUB_POLYGON} pathOptions={{
          color: anyOn ? '#00695c' : '#bdbdbd',
          weight: 3, fillColor: '#e0f2f1', fillOpacity: 0.7,
        }}>
          <Tooltip permanent direction="right" className="tooltip-light">
            <b>HSD Switchgear (SWG#1)</b>
          </Tooltip>
        </Polygon>

        <CircleMarker center={SOLAR.pos} radius={14} pathOptions={{
          color: st.solarBreaker ? '#f9a825' : '#bdbdbd', weight: 3,
          fillColor: st.solarBreaker ? '#fffde7' : '#f5f5f5', fillOpacity: 0.95
        }}>
          <Tooltip permanent direction="left" className="tooltip-light solar-tip">{SOLAR.label}</Tooltip>
        </CircleMarker>
        <CircleMarker center={UTILITY.pos} radius={12} pathOptions={{
          color: st.mainBreaker ? '#1565c0' : '#bdbdbd', weight: 3,
          fillColor: st.mainBreaker ? '#e3f2fd' : '#f5f5f5', fillOpacity: 0.95
        }}>
          <Tooltip permanent direction="bottom" className="tooltip-light">{UTILITY.label}</Tooltip>
        </CircleMarker>

        {FEEDERS.map(f => {
          const on = fdrOn(f.id, st);
          const faulted = st.faultLocation === f.id && !st.tripped.includes(f.id);
          const tripped = st.tripped.includes(f.id);
          const hovered = dragging && hoverFeeder === f.id;

          const boundaries = [0, ...f.switches.map(s => s.pathIdx), f.path.length - 1];
          const sections = [];
          for (let i = 0; i < boundaries.length - 1; i++) {
            sections.push({
              sectionIdx: i,
              pts: f.path.slice(boundaries[i], boundaries[i + 1] + 1),
            });
          }

          return (
            <React.Fragment key={f.id}>
              <Polyline positions={f.path} pathOptions={{ color: '#00000012', weight: 10, opacity: 0.4 }}/>
              <Polyline positions={f.path} pathOptions={{ color: '#ffffff', weight: on ? 7 : 4, opacity: 0.6 }}/>

              {sections.map(sec => {
                const secOn = sectionEnergized(f.id, sec.sectionIdx, st) && !tripped;
                const secFault = faulted;
                const lc = secFault || hovered ? '#d50000' : secOn ? f.color : '#cfd8dc';
                return (
                  <Polyline key={`${f.id}-sec-${sec.sectionIdx}`} positions={sec.pts}
                    pathOptions={{
                      color: lc,
                      weight: secFault ? 7 : hovered ? 8 : secOn ? 5 : 3,
                      opacity: secOn || secFault || hovered ? 1 : 0.45,
                      dashArray: secFault ? '6 6' : !secOn ? '4 6' : null,
                      className: secFault || hovered ? 'fault-line-active' : '',
                    }}
                    eventHandlers={{
                      click: () => { if (faultMode && on && !st.faultLocation) triggerFault(f.id); }
                    }}>
                    <Tooltip sticky className="tooltip-light">
                      <b>{f.label}</b><br/>
                      Section {sec.sectionIdx + 1} — {secOn ? '● ENERGIZED' : '○ DE-ENERGIZED'}
                    </Tooltip>
                  </Polyline>
                );
              })}

              {f.switches.map(sw => {
                const sp = f.path[sw.pathIdx];
                const cl = st[sw.id];
                return (
                  <CircleMarker key={sw.id} center={sp} radius={11}
                    pathOptions={{
                      color: cl ? '#2e7d32' : '#d32f2f', weight: 3,
                      fillColor: cl ? '#e8f5e9' : '#ffebee', fillOpacity: 0.95,
                      className: 'switch-marker',
                      interactive: true, bubblingMouseEvents: false,
                    }}
                    eventHandlers={{
                      click: (e) => { L.DomEvent.stopPropagation(e); toggle(sw.id); }
                    }}>
                    <Tooltip direction="right" className="tooltip-light">
                      <b>{sw.label}</b> — {cl ? 'CLOSED ✓' : 'OPEN ✗'}<br/>Click to toggle
                    </Tooltip>
                  </CircleMarker>
                );
              })}

              {f.buildings.map(b => {
                const isOn = bOn(b.id, st);
                const isFlt = bFlt(b.id, st);
                const col = isFlt ? '#d50000' : isOn ? '#0277bd' : '#90a4ae';
                const fill = isFlt ? '#ffcdd2' : isOn ? '#e1f5fe' : '#eceff1';
                const tap = f.path[Math.min(b.tapIdx, f.path.length - 1)];
                return (
                  <React.Fragment key={b.id}>
                    <Polyline positions={[tap, b.pos]} pathOptions={{
                      color: isFlt ? '#d50000' : isOn ? f.color : '#bdbdbd',
                      weight: 2, dashArray: '6 4', opacity: 0.6
                    }}/>
                    <CircleMarker center={[(tap[0] + b.pos[0]) / 2, (tap[1] + b.pos[1]) / 2]} radius={4}
                      pathOptions={{
                        color: isOn ? f.color : '#bdbdbd', weight: 1.5,
                        fillColor: '#fff', fillOpacity: 0.9
                      }}>
                      <Tooltip className="tooltip-light">Transformer — {b.kva}</Tooltip>
                    </CircleMarker>
                    <CircleMarker center={b.pos} radius={8}
                      pathOptions={{
                        color: col, weight: 2.5, fillColor: fill, fillOpacity: 0.9,
                        className: isFlt ? 'building-fault' : isOn ? 'building-on' : ''
                      }}>
                      <Tooltip className="tooltip-light">
                        <b>{b.label}</b><br/>{b.kva}<br/>
                        {isFlt ? '⚡ FAULT' : isOn ? '● Energized' : '○ De-energized'}
                      </Tooltip>
                    </CircleMarker>
                  </React.Fragment>
                );
              })}
            </React.Fragment>
          );
        })}

        {TIE_LINES.map(t => {
          const fF = FEEDERS.find(f => f.id === t.from);
          const fT = FEEDERS.find(f => f.id === t.to);
          if (!fF || !fT) return null;
          const p1 = fF.path[Math.min(t.fromIdx, fF.path.length - 1)];
          const p2 = fT.path[Math.min(t.toIdx, fT.path.length - 1)];
          const cl = st[t.switchId];
          return (
            <React.Fragment key={t.id}>
              <Polyline positions={[p1, p2]} pathOptions={{
                color: cl ? '#2e7d32' : '#9e9e9e',
                weight: cl ? 4 : 2,
                dashArray: cl ? null : '10 8', opacity: 0.7
              }}/>
              <CircleMarker center={[(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2]} radius={11}
                pathOptions={{
                  color: cl ? '#2e7d32' : '#ff8f00', weight: 2.5,
                  fillColor: cl ? '#e8f5e9' : '#fff8e1', fillOpacity: 0.95,
                  className: 'switch-marker',
                  interactive: true, bubblingMouseEvents: false,
                }}
                eventHandlers={{
                  click: (e) => { L.DomEvent.stopPropagation(e); toggle(t.switchId); }
                }}>
                <Tooltip className="tooltip-light">
                  <b>{t.label}</b><br/>{cl ? 'CLOSED ✓' : 'OPEN ✗'} — Click to toggle
                </Tooltip>
              </CircleMarker>
            </React.Fragment>
          );
        })}

        {/* Photo carousel: clickable camera badges over selected landmarks */}
        {/* In READ_ONLY mode, only show badges where bundled photos exist */}
        <ClickableAreaBadges
          areas={READ_ONLY
            ? CLICKABLE_AREAS.filter(a => (a.bundledPhotos && a.bundledPhotos.length > 0))
            : CLICKABLE_AREAS}
          onAreaClick={setOpenAreaId}
        />
      </MapContainer>

      {/* Photo carousel modal — opens when a badge is clicked */}
      {openAreaId && (
        <PhotoCarouselModal
          area={CLICKABLE_AREAS.find(a => a.area_id === openAreaId)}
          onClose={() => setOpenAreaId(null)}
        />
      )}

      {faultMode && !st.faultLocation && !dragging && (
        <div className="fault-overlay">⚡ Click on an energized feeder line to simulate a fault</div>
      )}
      {dragging && (
        <div className="fault-overlay drag-hint">
          {hoverFeeder ? '⚡ Release to fault this feeder' : '⚡ Drag onto a feeder line'}
        </div>
      )}

      {dragging && (
        <div className={`drag-cursor ${hoverFeeder ? 'drag-cursor-active' : ''}`}
             style={{ left: dragPos.x, top: dragPos.y }}>
          ⚡
        </div>
      )}

      {/* Fault GIF — slides in from top-left when a fault is triggered, fades out at trip */}
      {faultGifVisible && (
        <img
          src={`${process.env.PUBLIC_URL}/images/tree-on-line.gif`}
          alt="Tree branch falling on power line"
          className="fault-gif"
        />
      )}
    </div>
  );
}

export default App;
