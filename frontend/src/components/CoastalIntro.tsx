import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, Extrapolation, cancelAnimation, interpolate, useAnimatedStyle, useSharedValue, withTiming, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { ANIMATION, COLORS, FONTS } from '../constants/theme';
import { BrandLockup } from './BrandLockup';
import { PressableScale } from './PressableScale';
import { TRAMOS_OLA, ESPERA_MAX_LOGO_MS } from '../utils/ola';

interface Props {
  onFinish(): void;
  /** «salida» al cerrar sesión (021, criterio 13): mismo movimiento, otra frase. */
  variante?: 'entrada' | 'salida';
}

/**
 * Una sola pasada de espuma (011), con la marca completa antes de la ola (021, criterio 11):
 * la marca entra y se queda quieta, se desvanece y recién entonces sube la ola. Así la ola
 * nunca la cruza por la mitad. La animación espera a que cargue el ícono (en la web llega por
 * red), con un máximo de 1,5 s. «Salir» la termina al instante (criterio 12).
 */
export function CoastalIntro({ onFinish, variante = 'entrada' }: Props) {
  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const progress = useSharedValue(0);
  const [logoListo, setLogoListo] = useState(false);
  const terminado = useRef(false);
  const terminar = useCallback(() => {
    if (terminado.current) return;
    terminado.current = true;
    onFinish();
  }, [onFinish]);

  // Si el ícono tarda, no se deja a nadie esperando.
  useEffect(() => {
    const t = setTimeout(() => setLogoListo(true), ESPERA_MAX_LOGO_MS);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!logoListo) return undefined;
    progress.set(withTiming(1, { duration: ANIMATION.welcomeDuration, easing: Easing.linear, reduceMotion: ReduceMotion.System }));
    const timer = setTimeout(terminar, ANIMATION.welcomeDuration);
    return () => { clearTimeout(timer); cancelAnimation(progress); };
  }, [logoListo, terminar, progress]);

  const { marcaEntra, marcaQuieta, marcaSale, olaSube, olaTermina, telonSale } = TRAMOS_OLA;
  const marca = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: interpolate(p, [0, marcaEntra, marcaQuieta, marcaSale], [0, 1, 1, 0], Extrapolation.CLAMP),
      transform: [{ scale: interpolate(p, [0, marcaEntra], [0.92, 1], Extrapolation.CLAMP) }],
    };
  });
  const wave = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(progress.get(), [olaSube, olaTermina], [height, -height * 1.7], Extrapolation.CLAMP) }],
  }));
  const curtain = useAnimatedStyle(() => ({ opacity: interpolate(progress.get(), [0, telonSale, 1], [1, 1, 0], Extrapolation.CLAMP) }));

  return <Animated.View style={[styles.overlay, curtain]} accessibilityViewIsModal testID="coastal-intro">
    <Animated.View style={[styles.brand, marca]}>
      <BrandLockup onMarkLoad={() => setLogoListo(true)} />
      <Text style={styles.caption}>{variante === 'salida' ? 'Hasta pronto. Aquí te esperamos.' : 'Tu camino empieza en la costa.'}</Text>
    </Animated.View>
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, width, height: height * 1.8 }, wave]}>
      <Svg width="100%" height="100%" viewBox="0 0 400 1500" preserveAspectRatio="none">
        <Path fill={COLORS.blue} d="M0 70C80 140 120 0 220 65S330 130 400 50V1500H0Z" />
        <Path fill="none" stroke={COLORS.blueLight} strokeWidth="32" d="M-10 74C80 144 120 4 220 69S330 134 410 54" />
        <Path fill="none" stroke={COLORS.white} strokeWidth="10" d="M-10 64C80 134 120-6 220 59S330 124 410 44" />
        <Circle cx="60" cy="109" r="5" fill={COLORS.white} /><Circle cx="267" cy="106" r="8" fill={COLORS.white} /><Circle cx="319" cy="116" r="4" fill={COLORS.white} />
      </Svg>
    </Animated.View>
    <PressableScale onPress={terminar} accessibilityRole="button" accessibilityLabel="Salir de la animación" style={[styles.skip, { top: insets.top + 16 }]}>
      <Text style={styles.skipText}>Salir</Text>
      <Ionicons name="close" size={18} color={COLORS.wine} />
    </PressableScale>
  </Animated.View>;
}
const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: COLORS.sand, justifyContent: 'center', alignItems: 'center', zIndex: 100 },
  brand: { alignItems: 'center', paddingHorizontal: 24 },
  caption: { fontFamily: FONTS.body, fontSize: 14, color: COLORS.ink, marginTop: 16, textAlign: 'center' },
  skip: { position: 'absolute', right: 20, flexDirection: 'row', gap: 6, minWidth: 96, minHeight: 48, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface, borderRadius: 16, borderWidth: 1, borderColor: COLORS.outline },
  skipText: { color: COLORS.wine, fontFamily: 'Inter-Medium', fontSize: 15 },
});
