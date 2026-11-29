import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import type { TransitStop } from '../../shared/types.js';

interface TransitMapProps {
  userPos: { lat: number; lng: number } | null;
  routeStops: TransitStop[];
  currentStopIndex: number;
  destinationStop: TransitStop | null;
  liveGpsMode: boolean;
  onSelectStopFromMap?: (stop: TransitStop) => void;
}

export function TransitMap({
  userPos,
  routeStops,
  currentStopIndex,
  destinationStop,
  liveGpsMode,
  onSelectStopFromMap
}: TransitMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      zoomControl: true,
      attributionControl: true
    }).setView([19.0178, 72.8432], 12);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Re-render markers, route line, and viewport whenever state updates
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints: L.LatLngExpression[] = [];

    // 1. Curated route polyline & stop dots (when not in standalone India-wide place mode)
    if (!liveGpsMode && routeStops.length > 0) {
      const coords: L.LatLngExpression[] = routeStops.map((s) => [s.lat, s.lng]);
      L.polyline(coords, {
        color: '#38bdf8',
        weight: 4,
        opacity: 0.75,
        dashArray: '6 6'
      }).addTo(group);

      routeStops.forEach((stop, idx) => {
        const isCurrent = idx === currentStopIndex;
        const isDest = destinationStop?.id === stop.id;
        boundsPoints.push([stop.lat, stop.lng]);

        const marker = L.circleMarker([stop.lat, stop.lng], {
          radius: isDest ? 9 : isCurrent ? 8 : 5,
          color: isDest ? '#fde047' : isCurrent ? '#38bdf8' : '#94a3b8',
          weight: 2.5,
          fillColor: isDest ? '#ffb703' : isCurrent ? '#0ea5e9' : '#1e293b',
          fillOpacity: 1
        }).addTo(group);

        marker.bindTooltip(`${stop.name}`, {
          direction: 'top',
          offset: [0, -6]
        });

        if (onSelectStopFromMap) {
          marker.on('click', () => onSelectStopFromMap(stop));
        }
      });
    }

    // 2. Destination Pin
    if (destinationStop) {
      const destPos: L.LatLngExpression = [destinationStop.lat, destinationStop.lng];
      boundsPoints.push(destPos);

      // Highlight arrival geofence ring (450m)
      L.circle(destPos, {
        radius: 450,
        color: '#ffb703',
        weight: 1.5,
        fillColor: '#ffb703',
        fillOpacity: 0.14
      }).addTo(group);

      const destIcon = L.divIcon({
        className: 'bolisetu-dest-pin',
        html: '<div class="map-pin-dest">DEST</div>',
        iconSize: [44, 24],
        iconAnchor: [22, 12]
      });
      L.marker(destPos, { icon: destIcon })
        .addTo(group)
        .bindPopup(`<strong>${destinationStop.name}</strong><br/>${destinationStop.localName}`);
    }

    // 3. Live User / Vehicle Position Marker
    const activeVehiclePos =
      userPos ?? (routeStops[currentStopIndex] ? { lat: routeStops[currentStopIndex].lat, lng: routeStops[currentStopIndex].lng } : null);

    if (activeVehiclePos) {
      const uPos: L.LatLngExpression = [activeVehiclePos.lat, activeVehiclePos.lng];
      boundsPoints.push(uPos);

      if (destinationStop) {
        L.polyline([uPos, [destinationStop.lat, destinationStop.lng]], {
          color: '#ffb703',
          weight: 3,
          opacity: 0.9
        }).addTo(group);
      }

      const userIcon = L.divIcon({
        className: 'bolisetu-user-pin',
        html: '<div class="map-pin-user"><span class="pulse"></span><span class="dot"></span></div>',
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });
      L.marker(uPos, { icon: userIcon })
        .addTo(group)
        .bindPopup(userPos ? 'Your Live GPS Location' : `Simulated Location: ${routeStops[currentStopIndex]?.name ?? 'Transit'}`);
    }

    if (boundsPoints.length >= 2) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [28, 28], maxZoom: 15 });
    } else if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 14);
    }
  }, [userPos, routeStops, currentStopIndex, destinationStop, liveGpsMode, onSelectStopFromMap]);

  return (
    <div className="map-card">
      <div className="map-header">
        <span>Live Transit Map (OpenStreetMap)</span>
        <span className="map-legend">
          <i className="dot-you" /> You &nbsp; <i className="dot-dest" /> Destination
        </span>
      </div>
      <div ref={containerRef} className="leaflet-container-box" aria-label="Interactive transit map" />
    </div>
  );
}
