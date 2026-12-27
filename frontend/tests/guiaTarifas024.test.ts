// Spec 024, criterio 10: tarifas y novedades en Ayuda y Acerca de.
import * as fs from 'fs';
import * as path from 'path';
import { NOVEDADES, armarGuia, horaLegible, notaNocheEncomienda, type FilaZona } from '../src/utils/guiaTarifas';

const leer = (p: string) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const zona: FilaZona = { precio_por_persona: '0.50', precio_noche: '1.00', noche_desde: '22:00:00', noche_hasta: '05:00:00', recargo_noche_encomienda: '0.50' };

describe('024 · guía de tarifas', () => {
  test('ordena de menor a mayor precio, con mínimo y horario nocturno', () => {
    expect(armarGuia(zona, [
      { nombre: 'La Boca', precio_por_persona: '1.50', minimo_viaje: '3.00' },
      { nombre: 'Mirador', precio_por_persona: 1, minimo_viaje: null },
      { nombre: 'La Sequita', precio_por_persona: 1, minimo_viaje: null },
    ])).toEqual([
      { titulo: 'Viaje normal', precio: '$0.50', detalle: 'por persona' },
      { titulo: 'La Sequita', precio: '$1.00', detalle: 'por persona' },
      { titulo: 'Mirador', precio: '$1.00', detalle: 'por persona' },
      { titulo: 'La Boca', precio: '$1.50', detalle: 'por persona · mínimo $3.00 por viaje' },
      { titulo: 'De 10:00 p. m. a 5:00 a. m.', precio: '$1.00', detalle: 'por persona, como mínimo' },
    ]);
  });

  test('sin tarifa nocturna no muestra esa fila', () => {
    expect(armarGuia({ ...zona, precio_noche: null, noche_desde: null, noche_hasta: null }, [])).toHaveLength(1);
  });

  test('recargo nocturno de encomiendas, solo si la zona lo tiene', () => {
    expect(notaNocheEncomienda(zona)).toBe(' De 10:00 p. m. a 5:00 a. m. se suman $0.50.');
    expect(notaNocheEncomienda({ ...zona, recargo_noche_encomienda: null })).toBe('');
  });

  test('horas de 12 en el mediodía y la medianoche', () => {
    expect([horaLegible('00:30:00'), horaLegible('12:00:00')]).toEqual(['12:30 a. m.', '12:00 p. m.']);
  });

  test('está en Ayuda y en Acerca de, y ningún precio queda escrito en la app', () => {
    expect(leer('src/screens/SettingsScreen.tsx').match(/<GuiaTarifas \/>/g)).toHaveLength(2);
    expect(JSON.stringify(NOVEDADES)).not.toMatch(/\$|USD|\d[.,]\d{2}/);
    expect(leer('src/components/GuiaTarifas.tsx')).not.toMatch(/\$\d/);
  });
});
