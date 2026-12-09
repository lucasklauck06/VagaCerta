import { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { STATUS_STYLE } from '@/components/status-badge';
import { Brand } from '@/constants/theme';
import { formatPrice } from '@/lib/format';
import type { GeocodeSuggestion, LatLng, ParkingSummary } from '@/lib/parking-api';

export type ParkingMapProps = {
  parkings: ParkingSummary[];
  center: LatLng;
  showsUserLocation: boolean;
  onPressParking: (id: string) => void;
  destination?: GeocodeSuggestion | null;
  radiusM?: number;
};

function radiusToDelta(radiusM?: number): number {
  if (!radiusM) return 0.03;
  // 1 grau de latitude ≈ 111 km; multiplicador dá margem confortável ao redor do raio filtrado.
  return Math.min(0.45, Math.max(0.01, (radiusM / 111000) * 2.3));
}

const toRegion = (c: LatLng, radiusM?: number) => {
  const delta = radiusToDelta(radiusM);
  return { latitude: c.lat, longitude: c.lng, latitudeDelta: delta, longitudeDelta: delta };
};

export function ParkingMap({
  parkings,
  center,
  showsUserLocation,
  onPressParking,
  destination,
  radiusM,
}: ParkingMapProps) {
  const mapRef = useRef<MapView>(null);

  // Recentra quando o ponto de busca ou o raio do filtro mudam.
  useEffect(() => {
    mapRef.current?.animateToRegion(toRegion(center, radiusM), 400);
  }, [center, radiusM]);

  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFill}
      initialRegion={toRegion(center, radiusM)}
      showsUserLocation={showsUserLocation}
      showsMyLocationButton={showsUserLocation}
      toolbarEnabled={false}>
      {destination && (
        <Marker
          key={`dest:${destination.lat}:${destination.lng}`}
          identifier="search-destination"
          coordinate={{ latitude: destination.lat, longitude: destination.lng }}
          pinColor={Brand.primary}
          title="Destino pesquisado"
          description={destination.label}
          accessibilityLabel={`Destino pesquisado: ${destination.label}`}
        />
      )}
      {parkings.map((p) => (
        <Marker
          // status na key: remonta o marcador para a cor mudar quando o Realtime altera as vagas
          key={`${p.id}:${p.status}`}
          identifier={p.id}
          coordinate={{ latitude: p.lat, longitude: p.lng }}
          pinColor={STATUS_STYLE[p.status].pin}
          accessibilityLabel={`${p.name}, ${STATUS_STYLE[p.status].label}, ${formatPrice(p.pricePerHour)}`}
          onPress={() => onPressParking(p.id)}
        />
      ))}
    </MapView>
  );
}
