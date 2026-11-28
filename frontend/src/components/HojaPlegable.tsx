import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { PressableScale } from './PressableScale';
import { COLORS, FONTS, SPACING } from '../constants/theme';
import { accionTrasDeslizar } from '../utils/hojaMapa';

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

/**
 * Hoja del mapa que se pliega y se despliega (spec 021, criterios 1 a 5). El contenido no se
 * desmonta al plegar: solo se oculta, así lo escrito sigue ahí al abrir (criterio 3).
 * El gesto solo se activa con 12 px de recorrido vertical: un toque o mantener el SOS no lo
 * disparan (criterio 5).
 */
export const HojaPlegable: React.FC<Props> = ({ plegada, onPlegar, onDesplegar, cabecera, resumen, children }) => {
  const alTerminar = (dy: number, vy: number) => {
    const accion = accionTrasDeslizar(dy, vy);
    if (accion === 'plegar') onPlegar();
    else if (accion === 'desplegar') onDesplegar();
  };
  const deslizar = Gesture.Pan()
    .maxPointers(1)
    .activeOffsetY([-12, 12])
    .failOffsetX([-24, 24])
    .onEnd((e) => { runOnJS(alTerminar)(e.translationY, e.velocityY); });

  return (
    <View>
      <GestureDetector gesture={deslizar}>
        <View collapsable={false}>
          <PressableScale
            onPress={plegada ? onDesplegar : onPlegar}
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
      {plegada && (
        <PressableScale onPress={onDesplegar} accessibilityRole="button" accessibilityLabel={`${resumen}. Toca para ver las opciones`} style={styles.resumen}>
          <Text style={styles.resumenTexto} numberOfLines={1}>{resumen}</Text>
          <View style={styles.resumenAccion}>
            <Text style={styles.resumenAccionTexto}>Ver opciones</Text>
            <Ionicons name="chevron-up" size={18} color={COLORS.wine} />
          </View>
        </PressableScale>
      )}
      <View style={plegada ? styles.oculto : undefined} aria-hidden={plegada} importantForAccessibility={plegada ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  asaZona: { alignItems: 'center', justifyContent: 'center', minHeight: 24, paddingTop: SPACING.sm },
  asa: { width: 44, height: 5, borderRadius: 3, backgroundColor: COLORS.outline },
  resumen: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm, minHeight: 56, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm },
  resumenTexto: { flex: 1, fontFamily: 'Outfit-SemiBold', fontSize: FONTS.sizes.lg, color: COLORS.glassTextDark },
  resumenAccion: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 48 },
  resumenAccionTexto: { fontFamily: 'Inter-Medium', fontSize: FONTS.sizes.sm, color: COLORS.wine },
  oculto: { display: 'none' },
});

export default HojaPlegable;
