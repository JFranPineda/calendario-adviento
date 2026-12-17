# Calendario de adviento

Calendario web con un juego distinto por día, del 1 al 25 de diciembre, y una sorpresa al completar el 25.
React + Vite en GitHub Pages. Cuentas, progreso, cupones y fotos en Supabase (plan gratuito).

**Este repositorio es público. Las fotos no están aquí ni deben estarlo:** `fotos-top/`, `expected-design/` y `privado/` están en `.gitignore`.

## Cómo funciona

- Cada cajón se abre a medianoche de Lima. La fecha la decide el servidor: cambiar el reloj del equipo no abre nada.
- Cada cajón se abre en su fecha, a medianoche de Lima. En Panel > Días y juegos > Apertura se puede elegir otra fecha, abrirlo ya o cerrarlo a mano.
- Al ganar aparece la foto del día. La base solo entrega una foto a quien ganó ese día.
- Cada día tiene su canción: tema, artista y un tocadiscos que la reproduce desde YouTube sin salir de la página. Sigue sonando al pasar del juego a la foto.
- Los días 4, 11, 18, 25 y 31, encima de la foto, salen tres cupones al azar y se elige uno solo.
- Al completar el 25 aparecen los cajones del 26 al 31, cada uno con su fecha.
- `jesus` administra todo desde la pestaña Panel. `valia` ve, juega y canjea según los permisos que tenga activos.

## Instalación

### 1. Supabase

1. Crear un proyecto en [supabase.com](https://supabase.com).
2. **Authentication > Users > Add user**, con *Auto Confirm User* marcado, una vez por cuenta: correo y contraseña de Jesus y de Valia.
3. Generar el SQL con los correos, fuera del repositorio:
   ```bash
   sed 's/__CORREO_JESUS__/correo1/g; s/__CORREO_VALIA__/correo2/g' supabase/setup.sql > privado/setup-listo.sql
   ```
   En la página se entra con `jesus` o `valia`; el correo no aparece en ningún archivo público.
   Pegar `privado/setup-listo.sql` completo en **SQL Editor** y ejecutar. Debe responder `Listo. Cuentas: …`.
4. **Authentication > Sign In / Providers**: desactivar *Allow new users to sign up*.
5. Copiar la URL del proyecto y la clave *publishable* (la `service_role` o *secret* nunca se usa aquí).

**Cuenta de pruebas (opcional).** [supabase/crear-demo.sql](supabase/crear-demo.sql) crea `demo`, una copia de Valia con progreso propio. Conviene desactivarla en Panel > Cuentas al terminar.

### 2. Fotos

```bash
cp .env.example .env.produccion      # completar URL y clave publishable
node --env-file=.env.produccion scripts/subir-fotos.mjs
```

Pide la contraseña de `jesus` y sube las fotos según `privado/plan.json`:
`"día": ["archivo", "título", encuadre de 0 a 100]`. También se pueden subir y asignar desde Panel > Fotos.

Las canciones se cargan igual, desde `privado/canciones.json`, o una por una en Panel > Días y juegos:

```bash
node --env-file=.env.produccion scripts/subir-canciones.mjs
```

Conviene el enlace de la pista de audio (canal "Artista - Topic"): muestra la portada del disco en vez de un video.
El reproductor de YouTube queda a la vista a propósito: sus condiciones no permiten esconderlo y ahí aparece el botón para saltar anuncios.

### 3. GitHub Pages

```bash
gh repo create calendario-adviento --public --source=. --push
gh variable set VITE_SUPABASE_URL --body "https://TU-PROYECTO.supabase.co"
gh variable set VITE_SUPABASE_KEY --body "sb_publishable_..."
gh api -X POST repos/{owner}/{repo}/pages -f build_type=workflow
gh workflow run desplegar.yml
```

Cada push a `main` corre las pruebas y vuelve a publicar. Si una falla, queda en línea la versión anterior.

Para revisar lo publicado (solo lee):

```bash
CLAVE_JESUS=... node --env-file=.env.produccion scripts/verificar-publicado.mjs https://USUARIO.github.io/calendario-adviento/
```

### 4. En el iPhone

Abrir la página en Safari, **Compartir > Agregar a inicio**. Queda con su ícono y a pantalla completa. La primera vez pide entrar de nuevo.

## Desarrollo y pruebas

```bash
npm install
npx supabase start                   # requiere Docker
npm run probar                       # crea las cuentas locales y prueba permisos, fechas y cupones
npm run dev

npm test                             # reglas de los juegos y privacidad del repositorio
npm run probar:juegos                # gana los 31 juegos en un navegador (app en el puerto 5199)
MOTOR=iphone13 npm run probar:juegos # lo mismo con el motor de Safari; también plus y mini
```

`.env.local` apunta al Supabase local. `probar-reglas.mjs` borra el progreso y solo corre en local (contraseñas en `CLAVE_JESUS` y `CLAVE_VALIA` de `.env.local`; por defecto `solo-local-123`).

Los juegos están en `src/juegos/`. Para agregar uno se registra en `src/juegos/index.ts` y queda disponible en el panel.

Ilustraciones propias. Proyecto personal sin relación con Carolina Herrera.
