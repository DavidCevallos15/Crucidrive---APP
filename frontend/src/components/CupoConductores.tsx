import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { GlassButton } from './GlassButton';
import { PressableScale } from './PressableScale';
import { authFetch } from '../utils/authFetch';
import { API_CONFIG } from '../constants/config';
import { COLORS, FONTS, SHAPES, SPACING } from '../constants/theme';
import { fechaCorta, formatearMonto } from '../utils/creditos';
import {
  ETIQUETA_CUPO,
  ETIQUETA_VERIFICACION,
  FILTROS_CUPO,
  enlaceRecordatorio,
  filtrarCupo,
  type Cupo,
  type FilaCupo,
  type FiltroCupo,
} from '../utils/cupo';

const COLOR_CUPO: Record<Cupo, string> = {
  con_cupo: COLORS.success,
  casi_sin_cupo: COLORS.secondaryLight,
  sin_cupo: COLORS.dangerLight,
};

/**
 * Seguimiento de cupo de todos los conductores (022, criterios 1 y 2): aprobación, saldo, estado
 * de cupo, viajes que alcanzan, última recarga y servicios de 7 días. «Recordar por WhatsApp»
 * abre el chat con el mensaje escrito; la app no envía nada por su cuenta. Tocar la tarjeta abre
 * la ficha del conductor, donde está la recarga rápida (criterio 3).
 */
export const CupoConductores: React.FC<{ bottomInset: number }> = ({ bottomInset }) => {
  const router = useRouter();
  const [filas, setFilas] = useState<FilaCupo[] | null>(null);
  const [filtro, setFiltro] = useState<FiltroCupo>('todos');
  const [error, setError] = useState<string | null>(null);
  const [refrescando, setRefrescando] = useState(false);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      const r = await authFetch(API_CONFIG.endpoints.admin.cupo);
      const cuerpo = await r.json().catch(() => null);
      if (!r.ok) {
        setError(r.status === 404
          ? 'El servidor todavía no tiene esta función. Actualiza el backend de la VM.'
          : cuerpo?.message ?? 'No se pudo cargar el cupo.');
        return;
      }
      setFilas((cuerpo?.data ?? []) as FilaCupo[]);
    } catch {
      setError('Sin conexión con el servidor. Desliza hacia abajo para reintentar.');
    }
  }, []);

  useFocusEffect(useCallback(() => { void cargar(); }, [cargar]));

  const refrescar = useCallback(async () => {
    setRefrescando(true);
    await cargar();
    setRefrescando(false);
  }, [cargar]);

  const recordar = useCallback((fila: FilaCupo) => {
    const enlace = enlaceRecordatorio(fila);
    if (!enlace) return;
    void Linking.openURL(enlace).catch(() => setError('No se pudo abrir WhatsApp en este teléfono.'));
  }, []);

  const visibles = filas ? filtrarCupo(filas, filtro) : [];

  if (filas === null && !error) {
    return (
      <View style={styles.centro}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  return (
    <FlatList
      data={visibles}
      keyExtractor={(f) => f.conductorId}
      contentContainerStyle={[styles.lista, { paddingBottom: bottomInset + SPACING.lg }]}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={refrescar} tintColor={COLORS.primaryLight} />}
      ListHeaderComponent={
        <View>
          <View style={styles.filtros} accessibilityRole="radiogroup" accessibilityLabel="Filtrar por cupo">
            {FILTROS_CUPO.map((f) => {
              const activo = filtro === f.value;
              const cantidad = f.value === 'todos' ? filas?.length ?? 0 : filtrarCupo(filas ?? [], f.value).length;
              return (
                <PressableScale
                  key={f.value}
                  onPress={() => setFiltro(f.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: activo }}
                  accessibilityLabel={`${f.label}: ${cantidad}`}
                  style={[styles.filtro, activo && styles.filtroActivo]}
                >
                  <Text style={[styles.filtroTexto, activo && styles.filtroTextoActivo]}>{f.label} ({cantidad})</Text>
                </PressableScale>
              );
            })}
          </View>
          {error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
        </View>
      }
      ListEmptyComponent={
        error ? null : (
          <View style={styles.vacio}>
            <Ionicons name="checkmark-done-circle" size={40} color={COLORS.success} />
            <Text style={styles.vacioTitulo}>{filtro === 'todos' ? 'Todavía no hay conductores' : 'Nadie en este estado'}</Text>
          </View>
        )
      }
      renderItem={({ item }) => {
        const aprobado = item.estadoVerificacion === 'aprobado';
        const enlace = aprobado ? enlaceRecordatorio(item) : null;
        return (
          <View style={styles.tarjeta}>
            <PressableScale
              onPress={() => router.push(`/(app)/(admin)/${item.conductorId}` as never)}
              accessibilityRole="button"
              accessibilityLabel={`Abrir la ficha de ${item.nombre}`}
              pressedScale={0.98}
              style={styles.fila}
            >
              <View style={styles.tarjetaTexto}>
                <View style={styles.encabezado}>
                  <Text style={styles.nombre} numberOfLines={1}>{item.nombre || 'Sin nombre'}</Text>
                  {aprobado && (
                    <View style={[styles.etiqueta, { borderColor: COLOR_CUPO[item.cupo] }]}>
                      <Text style={[styles.etiquetaTexto, { color: COLOR_CUPO[item.cupo] }]}>{ETIQUETA_CUPO[item.cupo]}</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.detalle}>
                  {ETIQUETA_VERIFICACION[item.estadoVerificacion] ?? item.estadoVerificacion}
                  {aprobado ? `  ·  ${formatearMonto(item.saldo)}${item.viajesAlcanza != null ? `  ·  ~${item.viajesAlcanza} viajes` : ''}` : ''}
                </Text>
                {aprobado && (
                  <Text style={styles.fecha}>
                    {item.ultimaRecarga ? `Última recarga: ${fechaCorta(item.ultimaRecarga)}` : 'Sin recargas todavía'}
                    {`  ·  ${item.servicios7d} ${item.servicios7d === 1 ? 'servicio' : 'servicios'} en 7 días`}
                  </Text>
                )}
              </View>
              <Ionicons name="chevron-forward" size={22} color={COLORS.glassTextMutedDark} />
            </PressableScale>
            {enlace && (
              <GlassButton
                label="Recordar por WhatsApp"
                onPress={() => recordar(item)}
                variant="secondary"
                size="sm"
                leftIcon={<Ionicons name="logo-whatsapp" size={16} color={COLORS.ink} />}
              />
            )}
          </View>
        );
      }}
    />
  );
};

const styles = StyleSheet.create({
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  lista: { padding: SPACING.md, flexGrow: 1 },
  filtros: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, marginBottom: SPACING.md },
  filtro: {
    minHeight: 44, justifyContent: 'center', paddingHorizontal: SPACING.md,
    borderRadius: SHAPES.borderRadiusSm, backgroundColor: COLORS.glassBgDark,
  },
  filtroActivo: { backgroundColor: COLORS.wineSoft },
  filtroTexto: { color: COLORS.glassTextDark, fontFamily: FONTS.body, fontSize: FONTS.sizes.sm },
  filtroTextoActivo: { fontWeight: FONTS.weights.bold },
  tarjeta: {
    gap: SPACING.sm,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderRadius: SHAPES.borderRadiusMd,
    borderWidth: SHAPES.glassBorderWidth,
    borderColor: COLORS.glassBorderDark,
    backgroundColor: COLORS.glassSurface,
  },
  fila: { flexDirection: 'row', alignItems: 'center', minHeight: 56 },
  tarjetaTexto: { flex: 1, minWidth: 0 },
  encabezado: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, flexWrap: 'wrap' },
  nombre: { flexShrink: 1, fontSize: FONTS.sizes.base, fontFamily: FONTS.heading, fontWeight: FONTS.weights.semibold, color: COLORS.glassTextDark },
  etiqueta: { borderWidth: 1, borderRadius: SHAPES.borderRadiusSm, paddingHorizontal: SPACING.sm, paddingVertical: 2 },
  etiquetaTexto: { fontSize: FONTS.sizes.xs, fontFamily: FONTS.body, fontWeight: FONTS.weights.bold },
  detalle: { fontSize: FONTS.sizes.sm, fontFamily: FONTS.body, color: COLORS.glassTextDark, marginTop: 2 },
  fecha: { fontSize: FONTS.sizes.xs, fontFamily: FONTS.body, color: COLORS.glassTextMutedDark, marginTop: 2 },
  vacio: { alignItems: 'center', paddingTop: SPACING.xxl, paddingHorizontal: SPACING.lg },
  vacioTitulo: {
    fontSize: FONTS.sizes.lg, fontFamily: FONTS.heading, fontWeight: FONTS.weights.semibold,
    color: COLORS.glassTextDark, marginTop: SPACING.md,
  },
  error: { color: COLORS.dangerLight, fontSize: FONTS.sizes.sm, fontFamily: FONTS.body, marginBottom: SPACING.md },
});
