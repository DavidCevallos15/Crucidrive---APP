// Spec 024, Enmienda 1: precio de referencia de encomiendas por ruta.
import * as fs from 'fs';
import * as path from 'path';
import { SIN_REFERENCIA, pedirReferencia, textoReferencia, type ClienteReferencia } from '../src/utils/referenciaEncomienda';
import { argsCotizar } from '../src/utils/tarifa';
import { armarRutas } from '../src/utils/guiaTarifas';

const leer = (p: string) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const args = argsCotizar({ tipo: 'sector', sectorId: 'malecon' }, { tipo: 'sector', sectorId: 'la_boca' }, 1)!;

describe('024 · referencia de encomiendas', () => {
  test('envía solo la ruta y convierte la respuesta', async () => {
    const rpc = jest.fn(async () => ({ data: [{ precio: '3.00', nocturna: false }], error: null }));
    await expect(pedirReferencia({ rpc } as ClienteReferencia, args)).resolves.toEqual({ precio: 3, nocturna: false });
    expect(rpc).toHaveBeenCalledWith('referencia_encomienda', expect.not.objectContaining({ p_pasajeros: expect.anything() }));
  });

  test('ruta fuera de la lista: null; error del servidor: falla', async () => {
    await expect(pedirReferencia({ rpc: async () => ({ data: [], error: null }) }, args)).resolves.toBeNull();
    await expect(pedirReferencia({ rpc: async () => ({ data: null, error: { message: 'x' } }) }, args)).rejects.toThrow('x');
  });

  test('explica que es una referencia y nunca inventa una cifra', () => {
    expect(textoReferencia({ precio: 2, nocturna: false })).toBe('En esta ruta suele costar $2.00. Si ocupa mucho espacio, puede costar más.');
    expect(textoReferencia({ precio: 2.5, nocturna: true })).toContain('$2.50 (tarifa nocturna)');
    expect(textoReferencia(null)).toBe(SIN_REFERENCIA);
    expect(SIN_REFERENCIA).not.toMatch(/\d/);
  });

  test('si falla una actualización, se borra la cifra anterior', () => {
    expect(leer('src/hooks/useReferenciaEncomienda.ts')).toMatch(/\.catch\([\s\S]*setRespuesta\(\{ clave, valor: null \}\)/);
  });

  test('la guía ordena las rutas y une los nombres', () => {
    const puntos = [{ id: 'los_arenales', nombre: 'Los Arenales' }, { id: 'crucita', nombre: 'Crucita' }, { id: 'la_boca', nombre: 'La Boca' }];
    expect(armarRutas(puntos, [
      { desde_id: 'crucita', hasta_id: 'la_boca', precio: '3.00' },
      { desde_id: 'los_arenales', hasta_id: 'crucita', precio: '2.00' },
      { desde_id: 'los_arenales', hasta_id: 'los_arenales', precio: '1.50' },
      { desde_id: 'crucita', hasta_id: 'borrado', precio: '9.00' },
    ])).toEqual([
      { titulo: 'Dentro de Los Arenales', precio: '$1.50', detalle: '' },
      { titulo: 'Los Arenales – Crucita', precio: '$2.00', detalle: '' },
      { titulo: 'Crucita – La Boca', precio: '$3.00', detalle: '' },
    ]);
  });

  test('la encomienda sigue a convenir y ya no dice «el doble del pasaje»', () => {
    const mapa = leer('src/screens/MapScreen.tsx');
    expect(mapa).toContain("isParcel ? 'Precio a convenir' : tarifa.formattedPrice");
    expect(mapa).toContain('textoReferencia(referencia)');
    for (const f of ['src/utils/tarifa.ts', 'src/utils/tutoriales.ts', 'src/components/GuiaTarifas.tsx']) {
      expect(leer(f)).not.toContain('doble del pasaje');
    }
  });
});
