import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// Todo lo que está, o entraría, en el repositorio público.
const publicos = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' }).trim().split('\n');
const texto = publicos.filter((f) => !/\.(png|ico|woff2?)$|package-lock/.test(f)).map((f) => [f, readFileSync(f, 'utf8')] as const);

it('no hay fotos ni carpetas privadas', () => expect(publicos.filter((f) => /^(fotos-top|expected-design|privado)\/|\.(jpe?g|heic|mov|mp4)$/i.test(f))).toEqual([]));
it('no hay archivos .env reales', () => expect(publicos.filter((f) => /(^|\/)\.env/.test(f) && !f.endsWith('.env.example'))).toEqual([]));
it('no hay correos personales ni claves secretas', () => {
  for (const [f, t] of texto) {
    expect((t.match(/[\w.+-]+@(gmail|uni|hotmail|outlook|yahoo)\.\w+/gi) ?? []), f).toEqual([]);
    expect(/sb_secret_[A-Za-z0-9]{10}|eyJhbGciOi[\w-]{20,}\.[\w-]{20,}/.test(t), f).toBe(false);
  }
});
it('los nombres de las fotos no se filtran', () => expect(texto.filter(([f, t]) => !f.startsWith('pruebas/') && /Valia_|CasaEntreNous|Culebrillas|Yanahuara/.test(t)).map(([f]) => f)).toEqual([]));
it('la portada del repositorio no cuenta la sorpresa', () => expect(readFileSync('README.md', 'utf8')).not.toMatch(/sorpresa|\b(26|27|28|29|30|31)\b|\b4, 11\b|completar el 25/i));
it('tiene aviso de derechos reservados', () => expect(readFileSync('LICENSE', 'utf8')).toMatch(/Todos los derechos reservados/));
