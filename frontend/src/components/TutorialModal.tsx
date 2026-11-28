import React, { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { GlassButton } from './GlassButton';
import { PressableScale } from './PressableScale';
import { COLORS, FONTS, SPACING } from '../constants/theme';
import { pasoAnterior, pasoSiguiente, type Tutorial } from '../utils/tutoriales';

interface Props {
  tutorial: Tutorial | null;
  /** Se llama al terminar o al saltar: en ambos casos el tutorial queda visto (021, criterio 18). */
  onCerrar(): void;
}

/**
 * Tutorial de pasos (spec 021). Superficie opaca, sin blur (regla 6), botones grandes y
 * «Saltar» siempre a la vista. Un paso por pantalla, con puntos de avance.
 */
export const TutorialModal: React.FC<Props> = ({ tutorial, onCerrar }) => {
  const insets = useSafeAreaInsets();
  const [paso, setPaso] = useState(0);
  useEffect(() => { setPaso(0); }, [tutorial?.id]);
  if (!tutorial) return null;
  const total = tutorial.pasos.length;
  const actual = tutorial.pasos[Math.min(paso, total - 1)];
  const ultimo = paso >= total - 1;
  const siguiente = () => { const s = pasoSiguiente(paso, total); if (s === null) onCerrar(); else setPaso(s); };
  const icono = actual.icono as keyof typeof Ionicons.glyphMap;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCerrar} statusBarTranslucent>
      <View style={[styles.fondo, { paddingTop: insets.top + SPACING.md, paddingBottom: insets.bottom + SPACING.md }]}>
        <View style={styles.tarjeta} accessibilityViewIsModal>
          <View style={styles.cabecera}>
            <Text style={styles.titulo} accessibilityRole="header">{tutorial.titulo}</Text>
            <PressableScale onPress={onCerrar} accessibilityRole="button" accessibilityLabel="Saltar tutorial" style={styles.saltar}>
              <Text style={styles.saltarTexto}>Saltar</Text>
            </PressableScale>
          </View>

          <Animated.View key={paso} entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)} style={styles.cuerpo} accessibilityLiveRegion="polite">
            <View style={[styles.circulo, actual.destacado && styles.circuloDestacado]}>
              <Ionicons name={icono} size={40} color={actual.destacado ? COLORS.white : COLORS.wine} />
            </View>
            <Text style={styles.paso}>Paso {paso + 1} de {total}</Text>
            <Text style={[styles.subtitulo, actual.destacado && styles.subtituloDestacado]}>{actual.titulo}</Text>
            <Text style={styles.texto}>{actual.texto}</Text>
          </Animated.View>

          <View style={styles.puntos} accessible={false}>
            {tutorial.pasos.map((p, i) => <View key={p.titulo} style={[styles.punto, i === paso && styles.puntoActivo]} />)}
          </View>

          <View style={styles.acciones}>
            {paso > 0 && <GlassButton label="Atrás" variant="ghost" size="lg" onPress={() => setPaso(pasoAnterior(paso))} style={styles.atras} />}
            <GlassButton label={ultimo ? 'Entendido' : 'Siguiente'} size="lg" onPress={siguiente} style={styles.siguiente} />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: SPACING.md },
  tarjeta: { width: '100%', maxWidth: 480, backgroundColor: COLORS.surface, borderRadius: 28, padding: SPACING.lg, gap: SPACING.md },
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  titulo: { flex: 1, fontFamily: 'Outfit-SemiBold', fontSize: FONTS.sizes.lg, color: COLORS.ink },
  saltar: { minHeight: 48, minWidth: 72, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: COLORS.glassBgDark, paddingHorizontal: SPACING.md },
  saltarTexto: { fontFamily: 'Inter-Medium', fontSize: FONTS.sizes.sm, color: COLORS.wine },
  cuerpo: { alignItems: 'center', paddingVertical: SPACING.sm, minHeight: 230 },
  circulo: { width: 84, height: 84, borderRadius: 42, backgroundColor: COLORS.wineSoft, alignItems: 'center', justifyContent: 'center', marginBottom: SPACING.md },
  circuloDestacado: { backgroundColor: COLORS.wine },
  paso: { fontFamily: FONTS.body, fontSize: FONTS.sizes.xs, color: COLORS.glassTextMutedDark, marginBottom: SPACING.xs },
  subtitulo: { fontFamily: 'Outfit-SemiBold', fontSize: FONTS.sizes.xxl, color: COLORS.ink, textAlign: 'center', letterSpacing: -0.4 },
  subtituloDestacado: { color: COLORS.wine },
  texto: { fontFamily: FONTS.body, fontSize: FONTS.sizes.base, lineHeight: 24, color: COLORS.glassTextMutedDark, textAlign: 'center', marginTop: SPACING.sm },
  puntos: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  punto: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.outline },
  puntoActivo: { width: 22, backgroundColor: COLORS.wine },
  acciones: { flexDirection: 'row', gap: SPACING.sm },
  atras: { flex: 1 },
  siguiente: { flex: 2 },
});

export default TutorialModal;
