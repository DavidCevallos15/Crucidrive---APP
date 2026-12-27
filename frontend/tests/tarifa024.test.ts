// Spec 024: tarifas por destino, mínimo por viaje y tarifa nocturna.
import * as fs from 'fs';
import * as path from 'path';
import { aplicaMinimo, argsCotizar, cotizar, notaTarifa, type ClienteCotizar, type Cotizacion } from '../src/utils/tarifa';
import type { Lugar } from '../src/utils/lugares';

const leer = (p: string) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const lugar: Lugar = { id: 'l1', nombre: 'La Sequita', categoria: 'poblado', sector_id: 'los_arenales', lat: -0.8676, lng: -80.5071 };
const normal: Cotizacion = { total: 0.5, porPersona: 0.5, minimo: null, nocturna: false, destinoEspecial: null };

describe('024 · cotización', () => {
  test('sin origen o sin destino no se cotiza', () => {
    expect(argsCotizar(null, { tipo: 'sector', sectorId: 'la_boca' }, 1)).toBeNull();
    expect(argsCotizar({ tipo: 'sector', sectorId: 'malecon' }, null, 1)).toBeNull();
    expect(argsCotizar({ tipo: 'sector', sectorId: 'no_existe' }, { tipo: 'sector', sectorId: 'la_boca' }, 1)).toBeNull();
  });

  test('usa los mismos puntos que el pedido: centro del sector, GPS o lugar', () => {
    expect(argsCotizar({ tipo: 'gps', coords: { lat: -0.87, lng: -80.54 }, sectorId: 'malecon' }, { tipo: 'sector', sectorId: 'la_boca' }, 2)).toEqual({
      p_origen_lat: -0.87, p_origen_lng: -80.54, p_destino_lat: -0.80147852, p_destino_lng: -80.52098189,
      p_pasajeros: 2,
    });
    expect(argsCotizar({ tipo: 'sector', sectorId: 'malecon' }, { tipo: 'lugar', lugar }, 1)).toMatchObject({
      p_destino_lat: -0.8676, p_destino_lng: -80.5071,
    });
  });

  test('convierte la respuesta y falla si no hay cotización', async () => {
    const args = argsCotizar({ tipo: 'sector', sectorId: 'malecon' }, { tipo: 'sector', sectorId: 'la_boca' }, 1)!;
    const bien: ClienteCotizar = { rpc: async () => ({ data: [{ total: '3.00', por_persona: '1.50', minimo: '3.00', nocturna: false, destino_especial: 'La Boca' }], error: null }) };
    await expect(cotizar(bien, args)).resolves.toEqual({ total: 3, porPersona: 1.5, minimo: 3, nocturna: false, destinoEspecial: 'La Boca' });
    await expect(cotizar({ rpc: async () => ({ data: null, error: { message: 'x' } }) }, args)).rejects.toThrow('x');
    await expect(cotizar({ rpc: async () => ({ data: [], error: null }) }, args)).rejects.toThrow('Sin cotización');
  });

  test('explica por qué el precio no es el normal', () => {
    const boca: Cotizacion = { total: 3, porPersona: 1.5, minimo: 3, nocturna: false, destinoEspecial: 'La Boca' };
    expect(notaTarifa(normal, 3)).toBe('');
    expect(notaTarifa(boca, 1)).toBe('Mínimo $3.00 por viaje · La Boca');
    expect(notaTarifa(boca, 3)).toBe('Tarifa de La Boca');
    // Con el mínimo no se muestra «$1.50 c/u»: no cuadraría con el total.
    expect([1, 2, 3].map((n) => aplicaMinimo(boca, n))).toEqual([true, false, false]);
    expect(notaTarifa({ ...normal, total: 1, porPersona: 1, nocturna: true }, 1)).toBe('Tarifa nocturna');
  });
});

describe('024 · la app no fija precios', () => {
  test('ningún precio de viaje queda escrito en la app', () => {
    expect(leer('src/constants/sectors.ts')).not.toMatch(/PRICE_PER_PERSON|calculateFare/);
    expect(leer('src/hooks/useViajePasajero.ts')).not.toContain('calculateFare');
    expect(leer('src/hooks/useTariff.ts')).toContain('Se calcula al pedir');
  });

  test('cotiza con el punto exacto, no con el redondeado', () => {
    const hook = leer('src/hooks/useTariff.ts');
    expect(hook).toContain('argsExactos.current)');
    expect(hook).not.toContain('JSON.parse(clave)');
  });

  test('la encomienda sigue a convenir, con una referencia', () => {
    const mapa = leer('src/screens/MapScreen.tsx');
    expect(mapa).toContain("isParcel ? 'Precio a convenir' : tarifa.formattedPrice");
    expect(mapa).toContain('REFERENCIA_ENCOMIENDA');
  });
});
