// Spec 023: descargar la app desde tricimoto.app (/descargar).
import * as fs from 'fs';
import * as path from 'path';

const web = (archivo: string) => fs.readFileSync(path.join(__dirname, '..', '..', 'web', archivo), 'utf8');
const descargar = web('descargar.html');
const portada = web('index.html');

describe('023 · /descargar', () => {
  test('G1: un único valor PLAY_URL, vacío hasta publicar', () => {
    expect(descargar.match(/var PLAY_URL = '';/g)).toHaveLength(1);
    expect(portada).not.toContain('PLAY_URL');
  });

  test('criterio 1: sin publicar muestra «Próximamente» y la app web, sin enlaces rotos', () => {
    expect(descargar).toContain('Próximamente en Google Play');
    expect(descargar).toMatch(/id="play" href="#" hidden/);
    expect(descargar).toContain('href="https://app.tricimoto.app"');
  });

  test('criterio 2: publicada, en Android va directo a la ficha del paquete com.crucidrive.app', () => {
    expect(descargar).toContain('details?id=com.crucidrive.app');
    expect(descargar).toMatch(/if \(esAndroid\) location\.replace\(PLAY_URL\)/);
  });

  test('criterio 4: en iPhone, primero los pasos de la app web', () => {
    expect(descargar).toMatch(/esIphone = \/iPhone\|iPad\|iPod\/i/);
    expect(descargar).toContain('Agregar a inicio');
  });

  test('criterio 3: la portada lleva a /descargar y a la app web', () => {
    expect(portada).toContain('href="/descargar"');
    expect(portada).toContain('href="https://app.tricimoto.app"');
  });

  test('criterio 5: misma CSP, sin scripts ni imágenes externas y con los enlaces legales', () => {
    const csp = (html: string) => html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1];
    expect(csp(descargar)).toBe(csp(portada));
    expect(descargar).not.toMatch(/<script[^>]+src=|<img[^>]+src="https?:/);
    for (const ruta of ['/privacidad', '/terminos', '/reembolsos', '/eliminar-cuenta']) {
      expect(descargar).toContain(`href="${ruta}"`);
    }
    expect(descargar).toContain('911');
  });

  test('criterio 6: la portada sigue manejando la vuelta del correo de confirmación', () => {
    expect(portada).toContain('id="confirmado"');
    expect(portada).toContain('id="vencido"');
  });

  test('Enmienda 1: APK directo por /apk, con redirección temporal a un .apk', () => {
    expect(descargar).toMatch(/<a class="boton" href="\/apk">Descargar para Android<\/a>/);
    expect(descargar).not.toContain('expo.dev');
    const { redirects } = JSON.parse(web('vercel.json'));
    expect(redirects).toHaveLength(1);
    expect(redirects[0]).toMatchObject({ source: '/apk', permanent: false });
    // Solo orígenes propios: el build de EAS o el release del repo.
    expect(redirects[0].destination).toMatch(
      /^https:\/\/(expo\.dev\/artifacts\/eas\/|github\.com\/DavidCevallos15\/Crucidrive---APP\/releases\/)[\w\-/.]+\.apk$/,
    );
  });

  test('Enmienda 1: publicada en Play, el APK directo se oculta', () => {
    expect(descargar).toMatch(/if \(PLAY_URL\) \{[\s\S]*getElementById\('apk'\)\.hidden = true/);
  });

  test('Vercel sirve /descargar con las mismas cabeceras (cleanUrls)', () => {
    const vercel = JSON.parse(web('vercel.json'));
    expect(vercel.cleanUrls).toBe(true);
    expect(vercel.headers[0].source).toBe('/(.*)');
  });
});
