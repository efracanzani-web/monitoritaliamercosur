# Monitor Italia–Mercosur

Portal independiente sobre el rol de Italia en la implementación del acuerdo UE–Mercosur, en italiano, español y portugués.

Publicado en https://monitoritaliamercosur.org

- `public/index.html` – la página del portal (lee los datos de `public/data/`)
- `public/data/news.json` – la edición de la semana en curso (se actualiza cada día)
- `public/data/archive/` – una edición por semana (`AAAA-Www.json`) e `index.json`
- `public/data/site.json` – estado del acuerdo, cifras, ratificación y cronología
- `public/data/agenda.json`, `public/data/risorse.json` – agenda y enlaces útiles
- `fuentes.json` – fuentes de noticias
- `REDACCION.md` – guía para la actualización diaria
- `src/worker.js` – Worker de Cloudflare para la suscripción gratuita al informe mensual en PDF
- `scripts/new_week.py` – abre la semana nueva
- `scripts/validate.py` – controla los datos antes de publicar
- `scripts/monthly_pdf.py` – genera el informe mensual en PDF (IT, ES, PT)
- `wrangler.jsonc` – configuración de Cloudflare Workers

## Puesta en marcha de la suscripción

1. Cloudflare → Storage & Databases → KV → crear `MONITOR_SUBSCRIBERS` y pegar su id en `wrangler.jsonc`.
2. Resend → agregar y verificar el dominio `monitoritaliamercosur.org`.
3. En el Worker, cargar los secretos `RESEND_API_KEY` y `ADMIN_PASSWORD`.

Lista de suscriptores en CSV: `/api/admin/suscriptores.csv` (contraseña `ADMIN_PASSWORD`).
