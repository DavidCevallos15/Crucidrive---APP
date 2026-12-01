import React, { createContext, forwardRef, useContext, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS } from '../constants/theme';
import { regionToBbox, type MapRegionLike } from '../utils/mapBbox';
import { ESTILO_MAPA } from '../utils/estiloMapa';
import {
  REGION_CRUCITA,
  eventoToque,
  radioPrecision,
  urlScriptGoogleMaps,
  usarGoogleMaps,
  vistaDesdeRegion,
} from '../utils/mapaWeb';
import {
  allowsGoogleMapsByPreferences,
  readWebPreferences,
  subscribeWebPreferences,
} from '../utils/preferenciasWeb';

/**
 * Mapa de la app web (spec 018, Enmienda 1). Con la clave web de Google se ve Google Maps con el
 * mismo estilo que Android, y con los marcadores. Sin clave, o si Google no carga o rechaza la
 * clave, se usa OpenStreetMap como antes (criterio 15). Misma interfaz que react-native-maps en
 * lo que usan las pantallas: initialRegion, region, onPress, showsUserLocation y Marker.
 */
export const PROVIDER_GOOGLE = 'google';
export type Region = MapRegionLike;

const CLAVE = process.env.EXPO_PUBLIC_GOOGLE_MAPS_WEB_KEY;
const CALLBACK = '__crucidriveMapsListo';

type Google = any;
const ventana = () => window as unknown as Record<string, any>;

// ─── Carga única del script de Google ──────────────────────────────────────
let carga: Promise<Google> | null = null;
let claveRechazada = false;
const alRechazar = new Set<() => void>();

const cargarGoogleMaps = (clave: string): Promise<Google> => {
  if (carga) return carga;
  carga = new Promise<Google>((resolve, reject) => {
    const w = ventana();
    if (w.google?.maps?.Map) return resolve(w.google.maps);
    w[CALLBACK] = async () => {
      try {
        // Con loading=async las clases llegan por importLibrary.
        if (w.google.maps.importLibrary) {
          await w.google.maps.importLibrary('maps');
          await w.google.maps.importLibrary('marker');
        }
        resolve(w.google.maps);
      } catch (err) {
        reject(err);
      }
    };
    // Google llama a esta función global si la clave no es válida para este sitio.
    w.gm_authFailure = () => {
      claveRechazada = true;
      alRechazar.forEach((f) => f());
    };
    const script = document.createElement('script');
    script.src = urlScriptGoogleMaps(clave, CALLBACK);
    script.async = true;
    script.onerror = () => reject(new Error('No se pudo cargar Google Maps'));
    document.head.appendChild(script);
  }).catch((err) => {
    carga = null; // sin red: se reintenta la próxima vez que se abra un mapa
    throw err;
  });
  return carga;
};

// ─── Marcadores ────────────────────────────────────────────────────────────
const MapaContexto = createContext<Google | null>(null);

type Coordenada = { latitude: number; longitude: number };
type MarkerProps = { coordinate: Coordenada; title?: string; description?: string; children?: React.ReactNode };

/**
 * Un marcador con contenido propio (la tricimoto) se dibuja como círculo blanco con borde vino;
 * uno sin contenido, como el pin de Google. En el respaldo de OpenStreetMap no se dibujan.
 */
export const Marker = ({ coordinate, title, children }: MarkerProps) => {
  const mapa = useContext(MapaContexto);
  const marcador = useRef<Google | null>(null);
  const conContenido = Boolean(children);

  useEffect(() => {
    if (!mapa) return undefined;
    const g = ventana().google.maps;
    const m = new g.Marker({
      map: mapa,
      icon: conContenido
        ? { path: g.SymbolPath.CIRCLE, scale: 11, fillColor: '#FFFFFF', fillOpacity: 1, strokeColor: COLORS.primary, strokeWeight: 4 }
        : undefined,
    });
    marcador.current = m;
    return () => {
      m.setMap(null);
      marcador.current = null;
    };
  }, [mapa, conContenido]);

  useEffect(() => {
    marcador.current?.setPosition({ lat: coordinate.latitude, lng: coordinate.longitude });
    marcador.current?.setTitle(title ?? null);
  }, [mapa, conContenido, coordinate.latitude, coordinate.longitude, title]);

  return null;
};

// ─── Punto en vivo ─────────────────────────────────────────────────────────
const AZUL_PUNTO = '#1A73E8';
const ID_ESTILO_PUNTO = 'crucidrive-punto-en-vivo';

/** CSS del punto, una sola vez. Con «Reducir movimiento» el halo no late (criterio 25). */
const instalarEstiloPunto = () => {
  if (typeof document === 'undefined' || document.getElementById(ID_ESTILO_PUNTO)) return;
  const estilo = document.createElement('style');
  estilo.id = ID_ESTILO_PUNTO;
  estilo.textContent = `
.cd-punto{position:absolute;width:0;height:0;pointer-events:none}
.cd-punto span{position:absolute;left:-10px;top:-10px;width:20px;height:20px;border-radius:50%;box-sizing:border-box}
.cd-punto-halo{background:${AZUL_PUNTO};opacity:0;animation:cd-punto-latido 2s ease-out infinite}
.cd-punto-centro{background:${AZUL_PUNTO};border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35)}
@keyframes cd-punto-latido{0%{transform:scale(1);opacity:.45}100%{transform:scale(3);opacity:0}}
@media (prefers-reduced-motion: reduce){.cd-punto-halo{animation:none}}`;
  document.head.appendChild(estilo);
};

type PuntoEnVivo = { mover(centro: { lat: number; lng: number }, mapa: Google): void; setMap(mapa: Google | null): void };

/** OverlayView con un div propio: un Marker no admite halo animado. */
const crearPuntoEnVivo = (g: Google): PuntoEnVivo => {
  instalarEstiloPunto();
  class Punto extends (g.OverlayView as { new (): any }) {
    private centro: { lat: number; lng: number } | null = null;
    private readonly div: HTMLDivElement;

    constructor() {
      super();
      this.div = document.createElement('div');
      this.div.className = 'cd-punto';
      this.div.setAttribute('role', 'img');
      this.div.setAttribute('aria-label', 'Tu ubicación');
      this.div.innerHTML = '<span class="cd-punto-halo"></span><span class="cd-punto-centro"></span>';
    }

    onAdd() {
      this.getPanes()?.overlayLayer.appendChild(this.div);
    }

    draw() {
      if (!this.centro) return;
      const p = this.getProjection()?.fromLatLngToDivPixel(new g.LatLng(this.centro.lat, this.centro.lng));
      if (!p) return;
      this.div.style.left = `${p.x}px`;
      this.div.style.top = `${p.y}px`;
    }

    onRemove() {
      this.div.remove();
    }

    mover(centro: { lat: number; lng: number }, mapa: Google) {
      this.centro = centro;
      if (this.getMap() !== mapa) this.setMap(mapa);
      else this.draw();
    }
  }
  // setMap viene de OverlayView, que TypeScript no conoce (el script de Google se carga aparte).
  return new Punto() as unknown as PuntoEnVivo;
};

// ─── Mapa ──────────────────────────────────────────────────────────────────
type MapViewProps = {
  children?: React.ReactNode;
  style?: any;
  initialRegion?: MapRegionLike;
  region?: MapRegionLike;
  showsUserLocation?: boolean;
  onPress?: (e: ReturnType<typeof eventoToque>) => void;
  [otra: string]: unknown;
};

/** Lo que usan las pantallas por ref, igual que en react-native-maps (021, «Mi ubicación»). */
export type MapaWebRef = { animateToRegion(region: MapRegionLike, duracionMs?: number): void };

const MapView = forwardRef<MapaWebRef, MapViewProps>((props, ref) => {
  const { children, style, initialRegion, region, showsUserLocation, onPress } = props as MapViewProps;
  // Región pedida por «Mi ubicación» cuando el mapa es el respaldo de OpenStreetMap.
  const [regionOsm, setRegionOsm] = useState<MapRegionLike | null>(null);
  const [mapaAutorizado, setMapaAutorizado] = useState<boolean>(() => allowsGoogleMapsByPreferences(readWebPreferences()));
  const [modo, setModo] = useState<'google' | 'osm'>(
    usarGoogleMaps(CLAVE) && !claveRechazada && allowsGoogleMapsByPreferences(readWebPreferences()) ? 'google' : 'osm',
  );
  const [mapa, setMapa] = useState<Google | null>(null);
  const contenedor = useRef<HTMLDivElement | null>(null);
  const alTocar = useRef(onPress);
  alTocar.current = onPress;

  useImperativeHandle(ref, () => ({
    animateToRegion(destino: MapRegionLike) {
      if (mapa) {
        const vista = vistaDesdeRegion(destino, contenedor.current?.clientHeight || undefined);
        mapa.panTo(vista.center);
        mapa.setZoom(vista.zoom);
      } else {
        setRegionOsm(destino);
      }
    },
  }), [mapa]);

  // Escucha cambios en las preferencias web (spec 019, criterio 11).
  useEffect(() => subscribeWebPreferences((prefs) => {
    const allowed = allowsGoogleMapsByPreferences(prefs);
    setMapaAutorizado(allowed);
    if (!allowed) {
      setMapa(null);
      setModo('osm');
    } else if (usarGoogleMaps(CLAVE) && !claveRechazada) {
      setModo('google');
    }
  }), []);

  // Crear el mapa una vez que Google cargó.
  useEffect(() => {
    if (modo !== 'google' || !CLAVE || !mapaAutorizado) return undefined;
    let vivo = true;
    const volverAOsm = () => { if (vivo) setModo('osm'); };
    alRechazar.add(volverAOsm);
    cargarGoogleMaps(CLAVE)
      .then((g) => {
        if (!vivo || !contenedor.current) return;
        const vista = vistaDesdeRegion(region ?? initialRegion, contenedor.current.clientHeight || undefined);
        const m = new g.Map(contenedor.current, {
          ...vista,
          styles: ESTILO_MAPA,
          disableDefaultUI: true,
          clickableIcons: false,
          gestureHandling: 'greedy',
          keyboardShortcuts: false,
        });
        m.addListener('click', (e: Google) => {
          if (e?.latLng) alTocar.current?.(eventoToque(e.latLng.lat(), e.latLng.lng()));
        });
        setMapa(m);
      })
      .catch(volverAOsm);
    return () => {
      vivo = false;
      alRechazar.delete(volverAOsm);
    };
    // initialRegion solo sirve al crear; region se sigue en el efecto de abajo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modo, mapaAutorizado]);

  // region controlada (consola del conductor): mover el mapa cuando cambia.
  useEffect(() => {
    if (!mapa || !region) return;
    const vista = vistaDesdeRegion(region, contenedor.current?.clientHeight || undefined);
    mapa.panTo(vista.center);
    mapa.setZoom(vista.zoom);
  }, [mapa, region?.latitude, region?.longitude, region?.latitudeDelta]); // eslint-disable-line react-hooks/exhaustive-deps

  // Punto en vivo «Tú», como en Google Maps (021, Enmienda 1, criterios 24 y 25): punto azul con
  // borde blanco y halo que late, más un círculo con la precisión. Solo se dibuja: no se envía.
  useEffect(() => {
    if (!mapa || !showsUserLocation || typeof navigator === 'undefined' || !navigator.geolocation) return undefined;
    const g = ventana().google.maps;
    const punto = crearPuntoEnVivo(g);
    const precision = new g.Circle({
      map: null,
      clickable: false,
      zIndex: 1,
      strokeColor: AZUL_PUNTO,
      strokeOpacity: 0.3,
      strokeWeight: 1,
      fillColor: AZUL_PUNTO,
      fillOpacity: 0.12,
    });
    const quitar = () => {
      punto.setMap(null);
      precision.setMap(null);
    };
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const centro = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        punto.mover(centro, mapa);
        const radio = radioPrecision(pos.coords.accuracy);
        if (radio === null) {
          precision.setMap(null);
          return;
        }
        precision.setCenter(centro);
        precision.setRadius(radio);
        if (!precision.getMap()) precision.setMap(mapa);
      },
      quitar,
      { enableHighAccuracy: true, maximumAge: 5_000 },
    );
    return () => {
      navigator.geolocation.clearWatch(id);
      quitar();
    };
  }, [mapa, showsUserLocation]);

  if (modo === 'osm') return <MapaOsm style={style} region={regionOsm ?? region ?? initialRegion} onPress={onPress}>{children}</MapaOsm>;

  return (
    <View style={[styles.container, style]}>
      {React.createElement('div', {
        ref: contenedor,
        role: 'region',
        'aria-label': 'Mapa de Crucita',
        style: { width: '100%', height: '100%' },
      })}
      <MapaContexto.Provider value={mapa}>{children}</MapaContexto.Provider>
    </View>
  );
});
MapView.displayName = 'MapView';

/** Respaldo de OpenStreetMap (criterio 15): sin clave, sin Google o con la clave rechazada. */
const MapaOsm = ({ children, style, region, onPress }: { children?: React.ReactNode; style?: any; region?: MapRegionLike; onPress?: MapViewProps['onPress'] }) => {
  const marco = useRef<HTMLIFrameElement | null>(null);
  const centro = region ?? REGION_CRUCITA;
  // El iframe no entrega sus clics a la página. Cuando el foco pasa al iframe, la ventana
  // pierde el foco: eso cuenta como tocar el mapa (021, criterio 2).
  useEffect(() => {
    if (!onPress || typeof window === 'undefined') return undefined;
    const alPerderFoco = () => {
      if (document.activeElement && document.activeElement === marco.current) {
        onPress(eventoToque(centro.latitude, centro.longitude));
      }
    };
    window.addEventListener('blur', alPerderFoco);
    return () => window.removeEventListener('blur', alPerderFoco);
  }, [onPress, centro.latitude, centro.longitude]);
  return (
    <View style={[styles.container, style]}>
      {React.createElement('iframe', {
        ref: marco,
        title: 'Mapa de Crucita',
        src: `https://www.openstreetmap.org/export/embed.html?bbox=${regionToBbox(centro)}&layer=mapnik`,
        style: { border: 0, width: '100%', height: '100%' },
      })}
      <View style={styles.scrim} pointerEvents="none" />
      <Text style={styles.attribution} pointerEvents="none">
        © Colaboradores de OpenStreetMap
      </Text>
      {/* Fuera de Google no hay contexto: los Marker no dibujan nada. */}
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.blueLight,
    overflow: 'hidden',
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent',
  },
  // La licencia ODbL exige atribución visible; el aviso del propio mapa queda tapado por las fichas.
  attribution: {
    position: 'absolute',
    left: 16,
    top: 76,
    fontSize: 11,
    color: COLORS.ink,
    backgroundColor: COLORS.surface,
    padding: 4,
    borderRadius: 4,
  },
});

export default MapView;
