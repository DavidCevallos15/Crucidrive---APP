import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { authFetch } from '../utils/authFetch';
import { API_CONFIG } from '../constants/config';
import { COLORS, FONTS, SPACING } from '../constants/theme';

/**
 * Avisos de pedidos sin conductor (022, criterio 8): el conductor los apaga o enciende. Los
 * avisos de su saldo no se apagan aquí. Si el servidor aún no tiene la función, no se muestra.
 */
export const PreferenciaAvisosDemanda: React.FC = () => {
  const [activo, setActivo] = useState<boolean | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    void (async () => {
      try {
        const r = await authFetch(API_CONFIG.endpoints.driver.preferencias);
        if (!r.ok) return;
        const cuerpo = await r.json().catch(() => null);
        if (vivo && typeof cuerpo?.data?.avisosDemanda === 'boolean') setActivo(cuerpo.data.avisosDemanda);
      } catch {
        /* sin conexión: no se muestra */
      }
    })();
    return () => { vivo = false; };
  }, []);

  const cambiar = useCallback(async (valor: boolean) => {
    setGuardando(true);
    setMensaje(null);
    try {
      const r = await authFetch(API_CONFIG.endpoints.driver.preferencias, {
        method: 'PATCH',
        body: JSON.stringify({ avisosDemanda: valor }),
      });
      const cuerpo = await r.json().catch(() => null);
      if (!r.ok) {
        setMensaje(cuerpo?.message ?? 'No se pudo guardar.');
        return;
      }
      setActivo(Boolean(cuerpo?.data?.avisosDemanda));
      setMensaje(cuerpo?.message ?? null);
    } catch {
      setMensaje('Sin conexión. No se guardó el cambio.');
    } finally {
      setGuardando(false);
    }
  }, []);

  if (activo === null) return null;

  return (
    <View style={styles.caja}>
      <View style={styles.fila}>
        <Ionicons name="radio-outline" size={22} color={COLORS.primaryLight} />
        <View style={styles.texto}>
          <Text style={styles.titulo}>Avisos de pedidos cerca</Text>
          <Text style={styles.detalle}>
            Si estás desconectado y alguien pide tricimoto sin conductores disponibles, te avisamos. Máximo unos pocos al día y solo de día.
          </Text>
        </View>
        <Switch
          value={activo}
          onValueChange={(v) => void cambiar(v)}
          disabled={guardando}
          accessibilityLabel="Avisos de pedidos cerca"
          trackColor={{ true: COLORS.success, false: COLORS.glassBorderDark }}
        />
      </View>
      {mensaje && <Text style={styles.mensaje} accessibilityLiveRegion="polite">{mensaje}</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  caja: { paddingVertical: SPACING.sm },
  fila: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 56 },
  texto: { flex: 1 },
  titulo: { color: COLORS.glassTextDark, fontFamily: FONTS.body, fontSize: FONTS.sizes.base, fontWeight: FONTS.weights.semibold },
  detalle: { color: COLORS.glassTextMutedDark, fontFamily: FONTS.body, fontSize: FONTS.sizes.sm, marginTop: 2 },
  mensaje: { color: COLORS.glassTextMutedDark, fontFamily: FONTS.body, fontSize: FONTS.sizes.sm, marginTop: SPACING.xs },
});
