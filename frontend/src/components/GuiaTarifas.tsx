import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableScale } from './PressableScale';
import { COLORS, FONTS, SPACING } from '../constants/theme';
import { supabase } from '../utils/supabaseClient';
import {
  NOTA_GUIA, armarGuia, armarRutas, notaNocheEncomienda,
  type FilaDestino, type FilaGuia, type FilaPunto, type FilaRuta, type FilaZona,
} from '../utils/guiaTarifas';

interface Guia { viajes: FilaGuia[]; encomiendas: FilaGuia[]; notaNoche: string }

const cargar = async (): Promise<Guia> => {
  const [zona, destinos, puntos, rutas] = await Promise.all([
    supabase.from('zonas').select('precio_por_persona, precio_noche, noche_desde, noche_hasta, recargo_noche_encomienda').eq('activa', true).order('creado_en').limit(1),
    supabase.from('tarifas_destino').select('nombre, precio_por_persona, minimo_viaje').eq('activa', true),
    supabase.from('puntos_encomienda').select('id, nombre'),
    supabase.from('rutas_encomienda').select('desde_id, hasta_id, precio').eq('activa', true),
  ]);
  const fila = (zona.data as FilaZona[] | null)?.[0];
  if (zona.error || destinos.error || puntos.error || rutas.error || !fila) throw new Error('Tarifas no disponibles');
  return {
    viajes: armarGuia(fila, (destinos.data ?? []) as FilaDestino[]),
    encomiendas: armarRutas((puntos.data ?? []) as FilaPunto[], (rutas.data ?? []) as FilaRuta[]),
    notaNoche: notaNocheEncomienda(fila),
  };
};

const Lista = ({ filas }: { filas: FilaGuia[] }) => (
  <>
    {filas.map((f) => (
      <View key={f.titulo} style={styles.fila} accessible accessibilityLabel={`${f.titulo}: ${f.precio} ${f.detalle}`.trim()}>
        <View style={styles.flex}>
          <Text style={styles.destino}>{f.titulo}</Text>
          {!!f.detalle && <Text style={styles.detalle}>{f.detalle}</Text>}
        </View>
        <Text style={styles.precio}>{f.precio}</Text>
      </View>
    ))}
  </>
);

/** Precios vigentes, leídos del servidor (024, criterio 10). */
export const GuiaTarifas = () => {
  const [guia, setGuia] = useState<Guia | null>(null);
  const [fallo, setFallo] = useState(false);
  const pedir = useCallback(() => {
    setFallo(false);
    cargar().then(setGuia).catch((error) => { console.warn('[Tarifas] No se pudo cargar la guía:', error); setFallo(true); });
  }, []);
  useEffect(pedir, [pedir]);

  return (
    <View style={styles.seccion}>
      <Text style={styles.titulo} accessibilityRole="header">Tarifas</Text>
      {!guia && !fallo && <Text style={styles.texto}>Cargando tarifas…</Text>}
      {fallo && (
        <PressableScale onPress={pedir} accessibilityRole="button" style={styles.reintentar}>
          <Text style={styles.texto}>No se pudieron cargar las tarifas. Toca para reintentar.</Text>
        </PressableScale>
      )}
      {guia && <>
        <Lista filas={guia.viajes} />
        <Text style={[styles.texto, styles.nota]}>{NOTA_GUIA}</Text>
        {guia.encomiendas.length > 0 && <>
          <Text style={[styles.titulo, styles.subtitulo]} accessibilityRole="header">Encomiendas: precio de referencia</Text>
          <Lista filas={guia.encomiendas} />
        </>}
        <Text style={[styles.texto, styles.nota]}>El precio final se acuerda por el chat; si el paquete ocupa mucho espacio, puede costar más.{guia.notaNoche}</Text>
      </>}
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
  subtitulo: { marginTop: SPACING.lg },
  nota: { marginTop: SPACING.sm },
  reintentar: { minHeight: 48, justifyContent: 'center' },
});
