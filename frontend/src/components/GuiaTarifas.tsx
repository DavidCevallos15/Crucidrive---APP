import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableScale } from './PressableScale';
import { COLORS, FONTS, SPACING } from '../constants/theme';
import { supabase } from '../utils/supabaseClient';
import { REFERENCIA_ENCOMIENDA } from '../utils/tarifa';
import { NOTA_GUIA, armarGuia, type FilaDestino, type FilaGuia, type FilaZona } from '../utils/guiaTarifas';

const cargar = async (): Promise<FilaGuia[]> => {
  const [zona, destinos] = await Promise.all([
    supabase.from('zonas').select('precio_por_persona, precio_noche, noche_desde, noche_hasta').eq('activa', true).order('creado_en').limit(1),
    supabase.from('tarifas_destino').select('nombre, precio_por_persona, minimo_viaje').eq('activa', true),
  ]);
  const fila = (zona.data as FilaZona[] | null)?.[0];
  if (zona.error || destinos.error || !fila) throw new Error('Tarifas no disponibles');
  return armarGuia(fila, (destinos.data ?? []) as FilaDestino[]);
};

/** Precios vigentes, leídos del servidor (024, criterio 10). */
export const GuiaTarifas = () => {
  const [filas, setFilas] = useState<FilaGuia[] | null>(null);
  const [fallo, setFallo] = useState(false);
  const pedir = useCallback(() => {
    setFallo(false);
    cargar().then(setFilas).catch((error) => { console.warn('[Tarifas] No se pudo cargar la guía:', error); setFallo(true); });
  }, []);
  useEffect(pedir, [pedir]);

  return (
    <View style={styles.seccion}>
      <Text style={styles.titulo} accessibilityRole="header">Tarifas</Text>
      {!filas && !fallo && <Text style={styles.texto}>Cargando tarifas…</Text>}
      {fallo && (
        <PressableScale onPress={pedir} accessibilityRole="button" style={styles.reintentar}>
          <Text style={styles.texto}>No se pudieron cargar las tarifas. Toca para reintentar.</Text>
        </PressableScale>
      )}
      {filas?.map((f) => (
        <View key={f.titulo} style={styles.fila} accessible accessibilityLabel={`${f.titulo}: ${f.precio} ${f.detalle}`}>
          <View style={styles.flex}>
            <Text style={styles.destino}>{f.titulo}</Text>
            <Text style={styles.detalle}>{f.detalle}</Text>
          </View>
          <Text style={styles.precio}>{f.precio}</Text>
        </View>
      ))}
      {filas && <Text style={[styles.texto, styles.nota]}>{NOTA_GUIA}</Text>}
      <Text style={[styles.texto, styles.nota]}>Encomiendas: precio a convenir por el chat. {REFERENCIA_ENCOMIENDA}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  seccion: { marginTop: SPACING.md, marginBottom: SPACING.lg },
  titulo: { color: COLORS.glassTextDark, fontFamily: 'Outfit-SemiBold', fontSize: FONTS.sizes.lg, marginBottom: SPACING.sm },
  fila: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.sm, borderBottomWidth: 1, borderBottomColor: COLORS.glassBorderDark },
  flex: { flex: 1 },
  destino: { color: COLORS.glassTextDark, fontFamily: FONTS.body, fontSize: FONTS.sizes.base },
  detalle: { color: COLORS.glassTextMutedDark, fontFamily: FONTS.body, fontSize: FONTS.sizes.xs, lineHeight: 19 },
  precio: { color: COLORS.glassTextDark, fontFamily: 'Outfit-SemiBold', fontSize: FONTS.sizes.lg },
  texto: { color: COLORS.glassTextMutedDark, fontFamily: FONTS.body, fontSize: FONTS.sizes.sm, lineHeight: 24 },
  nota: { marginTop: SPACING.sm },
  reintentar: { minHeight: 48, justifyContent: 'center' },
});
