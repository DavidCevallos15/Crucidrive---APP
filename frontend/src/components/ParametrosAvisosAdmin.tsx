import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GlassButton } from './GlassButton';
import { GlassInput } from './GlassInput';
import { COLORS, FONTS, SHAPES, SPACING } from '../constants/theme';
import { leerMonto, type ParametrosCobro } from '../utils/creditos';
import { CAMPOS_AVISO, leerEntero, type CampoAviso } from '../utils/cupo';

type Textos = Record<CampoAviso | 'umbral_aviso', string>;

const aTextos = (p: ParametrosCobro): Textos => ({
  umbral_aviso: Number(p.umbral_aviso ?? 1).toFixed(2),
  avisos_desde: String(p.avisos_desde ?? 6),
  avisos_hasta: String(p.avisos_hasta ?? 21),
  recordatorio_hora: String(p.recordatorio_hora ?? 7),
  demanda_cada_min: String(p.demanda_cada_min ?? 45),
  demanda_max_dia: String(p.demanda_max_dia ?? 4),
});

/**
 * Parámetros de los avisos al conductor (022): umbral de «casi sin cupo», horario de avisos,
 * hora del recordatorio y frecuencia de los avisos de pedidos sin conductor. La BD vuelve a
 * validar rangos y que el horario empiece antes de terminar.
 */
export const ParametrosAvisosAdmin: React.FC<{
  parametros: ParametrosCobro;
  guardando: boolean;
  guardar: (cambios: Partial<ParametrosCobro>) => Promise<void>;
}> = ({ parametros, guardando, guardar }) => {
  const [textos, setTextos] = useState<Textos>(() => aTextos(parametros));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { setTextos(aTextos(parametros)); }, [parametros]);

  const enviar = () => {
    const cambios: Partial<ParametrosCobro> = {};
    const umbral = leerMonto(textos.umbral_aviso);
    if (umbral === null || umbral < 0) {
      setError('Revisa el umbral: un monto positivo con 2 decimales como máximo.');
      return;
    }
    if (umbral !== Number(parametros.umbral_aviso)) cambios.umbral_aviso = umbral;
    for (const { clave, label, min, max } of CAMPOS_AVISO) {
      const valor = leerEntero(textos[clave], min, max);
      if (valor === null) {
        setError(`Revisa «${label}»: un número entero entre ${min} y ${max}.`);
        return;
      }
      if (valor !== Number(parametros[clave])) cambios[clave] = valor;
    }
    const desde = cambios.avisos_desde ?? Number(parametros.avisos_desde);
    const hasta = cambios.avisos_hasta ?? Number(parametros.avisos_hasta);
    if (desde >= hasta) {
      setError('El horario de avisos debe empezar antes de terminar.');
      return;
    }
    setError(null);
    if (Object.keys(cambios).length > 0) void guardar(cambios);
  };

  return (
    <View style={styles.caja}>
      <Text style={styles.subtitulo}>Avisos al conductor</Text>
      <Text style={styles.texto}>
        «Casi sin cupo» cuando el saldo baja del umbral; «Sin cupo» cuando no alcanza para recibir ofertas. Los avisos de pedidos sin
        conductor van a los conductores desconectados con cupo. Todo dentro del horario (hora de Ecuador).
      </Text>
      <GlassInput
        label="Umbral de «casi sin cupo» (USD)"
        keyboardType="decimal-pad"
        value={textos.umbral_aviso}
        onChangeText={(v) => { setTextos({ ...textos, umbral_aviso: v }); setError(null); }}
        maxLength={7}
      />
      {CAMPOS_AVISO.map(({ clave, label }) => (
        <GlassInput
          key={clave}
          label={label}
          keyboardType="number-pad"
          value={textos[clave]}
          onChangeText={(v) => { setTextos({ ...textos, [clave]: v }); setError(null); }}
          maxLength={4}
        />
      ))}
      {error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
      <GlassButton label="Guardar avisos" onPress={enviar} variant="primary" size="lg" loading={guardando} />
    </View>
  );
};

const styles = StyleSheet.create({
  caja: {
    marginBottom: SPACING.md,
    padding: SPACING.md,
    borderRadius: SHAPES.borderRadiusMd,
    borderWidth: SHAPES.glassBorderWidth,
    borderColor: COLORS.glassBorderDark,
    backgroundColor: COLORS.glassSurface,
  },
  subtitulo: { fontSize: FONTS.sizes.lg, fontFamily: FONTS.heading, fontWeight: FONTS.weights.bold, color: COLORS.glassTextDark, marginBottom: SPACING.xs },
  texto: { fontSize: FONTS.sizes.sm, fontFamily: FONTS.body, color: COLORS.glassTextMutedDark, marginBottom: SPACING.md },
  error: { color: COLORS.dangerLight, fontSize: FONTS.sizes.sm, fontFamily: FONTS.body, marginBottom: SPACING.sm },
});
