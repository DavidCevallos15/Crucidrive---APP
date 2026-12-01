import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  ReduceMotion,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { PressableScale } from './PressableScale';
import { COLORS, FONTS, SPACING } from '../constants/theme';
import {
  DURACION_HOJA_MS,
  accionTrasDeslizar,
  altoDuranteArrastre,
  altoTrasSoltar,
  progresoHoja,
  type AccionHoja,
} from '../utils/hojaMapa';

interface Props {
  plegada: boolean;
  onPlegar(): void;
  onDesplegar(): void;
  /** Cabecera fija (sector y SOS): siempre visible y también sirve para deslizar. */
  cabecera: React.ReactNode;
  /** Texto de la fila que queda con la hoja plegada (criterio 1). */
  resumen: string;
  children: React.ReactNode;
}

/** Alto de la fila «¿A dónde vas? · Ver opciones» con la hoja plegada. */
const ALTO_RESUMEN = 56;

const ANIMACION = {
  duration: DURACION_HOJA_MS,
  easing: Easing.out(Easing.cubic),
  reduceMotion: ReduceMotion.System,
};

/**
 * Hoja del mapa que se pliega y se despliega (spec 021, criterios 1 a 5) y sigue al dedo mientras
 * se arrastra (Enmienda 1, criterios 20 a 23). El contenido no se desmonta al plegar: solo se
 * recorta, así lo escrito sigue ahí al abrir (criterio 3).
 * El gesto solo se activa con 12 px de recorrido vertical: un toque o mantener el SOS no lo
 * disparan (criterio 5).
 */
export const HojaPlegable: React.FC<Props> = ({ plegada, onPlegar, onDesplegar, cabecera, resumen, children }) => {
  // Alto natural del cuerpo abierto; 0 hasta la primera medición.
  const [altoAbierto, setAltoAbierto] = useState(0);
  const abiertoSV = useSharedValue(0);
  const alto = useSharedValue(0);
  const inicio = useSharedValue(0);
  const arrastrando = useSharedValue(false);
  const plegadaSV = useSharedValue(plegada);

  // Tocar el asa, «Ver opciones» o el mapa cambia `plegada` desde afuera: se anima (criterio 21).
  useEffect(() => {
    plegadaSV.set(plegada);
    if (abiertoSV.get() > 0) alto.set(withTiming(plegada ? 0 : abiertoSV.get(), ANIMACION));
  }, [plegada, alto, abiertoSV, plegadaSV]);

  // El contenido cambia de alto (resultados del buscador): la hoja abierta lo toma sin animar.
  const medir = useCallback((e: LayoutChangeEvent) => {
    const medido = Math.ceil(e.nativeEvent.layout.height);
    if (medido <= 0 || medido === abiertoSV.get()) return;
    abiertoSV.set(medido);
    setAltoAbierto(medido);
    if (!plegadaSV.get() && !arrastrando.get()) alto.set(medido);
  }, [abiertoSV, alto, arrastrando, plegadaSV]);

  // En la web, soltar un arrastre también dispara el toque de abajo: se ignora justo después.
  const ultimoArrastre = useRef(0);
  const tocar = useCallback((accion: () => void) => () => {
    if (Date.now() - ultimoArrastre.current > 300) accion();
  }, []);

  const alTerminar = useCallback((accion: AccionHoja) => {
    ultimoArrastre.current = Date.now();
    if (accion === 'plegar') onPlegar();
    else if (accion === 'desplegar') onDesplegar();
  }, [onPlegar, onDesplegar]);

  // Un detector por zona: un mismo gesto no puede ir en dos GestureDetector.
  const crearDeslizar = () => Gesture.Pan()
    .maxPointers(1)
    .activeOffsetY([-12, 12])
    .failOffsetX([-24, 24])
    .onStart(() => {
      arrastrando.set(true);
      inicio.set(alto.get());
    })
    .onUpdate((e) => {
      alto.set(altoDuranteArrastre(inicio.get(), e.translationY, abiertoSV.get()));
    })
    .onEnd((e) => {
      const accion = accionTrasDeslizar(e.translationY, e.velocityY);
      alto.set(withTiming(altoTrasSoltar(accion, plegadaSV.get(), abiertoSV.get()), ANIMACION));
      runOnJS(alTerminar)(accion);
    })
    .onFinalize(() => {
      arrastrando.set(false);
    });
  const deslizarCabecera = crearDeslizar();
  const deslizarResumen = crearDeslizar();

  const estiloCuerpo = useAnimatedStyle(() => ({ height: alto.get() }));
  const estiloResumen = useAnimatedStyle(() => {
    // Sin medir todavía, la fila depende solo de si está plegada.
    const progreso = abiertoSV.get() > 0 ? progresoHoja(alto.get(), abiertoSV.get()) : plegadaSV.get() ? 0 : 1;
    return {
      height: interpolate(progreso, [0, 1], [ALTO_RESUMEN, 0]),
      opacity: interpolate(progreso, [0, 0.6], [1, 0], 'clamp'),
    };
  });

  return (
    <View>
      <GestureDetector gesture={deslizarCabecera}>
        <View collapsable={false}>
          <PressableScale
            onPress={tocar(plegada ? onDesplegar : onPlegar)}
            accessibilityRole="button"
            accessibilityLabel={plegada ? 'Mostrar opciones del viaje' : 'Ocultar opciones y ver el mapa'}
            accessibilityState={{ expanded: !plegada }}
            style={styles.asaZona}
          >
            <View style={styles.asa} />
          </PressableScale>
          {cabecera}
        </View>
      </GestureDetector>
      <GestureDetector gesture={deslizarResumen}>
        <Animated.View
          collapsable={false}
          style={[styles.resumenMarco, estiloResumen]}
          pointerEvents={plegada ? 'auto' : 'none'}
          aria-hidden={!plegada}
          importantForAccessibility={plegada ? 'auto' : 'no-hide-descendants'}
        >
          <PressableScale
            onPress={tocar(onDesplegar)}
            accessibilityRole="button"
            accessibilityLabel={`${resumen}. Toca para ver las opciones`}
            style={styles.resumen}
          >
            <Text style={styles.resumenTexto} numberOfLines={1}>{resumen}</Text>
            <View style={styles.resumenAccion}>
              <Text style={styles.resumenAccionTexto}>Ver opciones</Text>
              <Ionicons name="chevron-up" size={18} color={COLORS.wine} />
            </View>
          </PressableScale>
        </Animated.View>
      </GestureDetector>
      {/* Hasta medirlo, el cuerpo va con su alto natural (o en 0 si empieza plegada). */}
      <Animated.View
        style={[styles.cuerpo, altoAbierto > 0 ? estiloCuerpo : plegada ? styles.cerrado : undefined]}
        pointerEvents={plegada ? 'none' : 'auto'}
        aria-hidden={plegada}
        importantForAccessibility={plegada ? 'no-hide-descendants' : 'auto'}
      >
        <View onLayout={medir}>{children}</View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  asaZona: { alignItems: 'center', justifyContent: 'center', minHeight: 24, paddingTop: SPACING.sm },
  asa: { width: 44, height: 5, borderRadius: 3, backgroundColor: COLORS.outline },
  resumenMarco: { overflow: 'hidden' },
  resumen: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm, height: ALTO_RESUMEN, paddingHorizontal: SPACING.md },
  resumenTexto: { flex: 1, fontFamily: 'Outfit-SemiBold', fontSize: FONTS.sizes.lg, color: COLORS.glassTextDark },
  resumenAccion: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 48 },
  resumenAccionTexto: { fontFamily: 'Inter-Medium', fontSize: FONTS.sizes.sm, color: COLORS.wine },
  cuerpo: { overflow: 'hidden' },
  cerrado: { height: 0 },
});

export default HojaPlegable;
