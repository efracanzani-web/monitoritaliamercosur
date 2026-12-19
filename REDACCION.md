# Guía de redacción – Monitor Italia–Mercosur

Instrucciones para actualizar cada día https://monitoritaliamercosur.org.

## Qué es el portal

Un monitor independiente sobre **el rol de Italia en la implementación del acuerdo UE–Mercosur**, en italiano (versión principal), español y portugués. Lema: *L'Italia nell'accordo UE–Mercosur: imprese, istituzioni e notizie*.

## Ritmo: edición semanal que crece cada día

- Cada día, a las 7:15 (hora de Buenos Aires), se **agregan** las noticias nuevas a la semana en curso, **sin borrar** las de los días anteriores.
- La semana va de **lunes a domingo**. El lunes empieza una semana nueva: antes de agregar noticias, ejecutar siempre `python3 scripts/new_week.py`. El script archiva la semana anterior y deja `news.json` vacío para la nueva; si la semana ya está abierta, no hace nada.
- Volumen esperado: **entre 3 y 8 noticias por día**. Algunos días habrá menos; no rellenar con noticias flojas. Si no hay nada relevante, no se agrega nada (pero se actualiza `updated` y, si hace falta, el resumen).

## Qué entra

Entra una noticia solo si tiene un **vínculo directo** con alguno de estos temas:
- Italia y el acuerdo UE–Mercosur (posición del Gobierno, Parlamento italiano, eurodiputados italianos, gremios y organizaciones agrícolas italianas).
- El proceso del acuerdo: ratificaciones, TJUE, Consejo, Comisión, Consejo y Comité de Comercio, salvaguardias, cumbres del Mercosur, Parlasur.
- **Empresas de un bloque que exportan al otro o invierten en él**, en las dos direcciones (empresas italianas en el Mercosur y empresas del Mercosur en Italia). Se priorizan las italianas; las de otros países europeos solo si la noticia es muy relevante para el acuerdo.
- Comercio y datos Italia–Mercosur, promoción comercial (ferias, misiones, eventos de ICE y de las Cámaras de Comercio Italianas).
- Estudios y análisis sobre el acuerdo.

No entran: noticias genéricas sobre Italia o sobre el Mercosur sin relación con el acuerdo o con el comercio y la inversión entre los dos bloques; notas repetidas; comunicados puramente publicitarios.

## Dónde buscar

Las fuentes están en `fuentes.json` (grupos: `istituzionale`, `agenzia`, `media`, `settore`, `imprese`, `comunita`).

1. **Fuentes institucionales:** revisarlas todos los días (Farnesina, ICE, Consejo de la UE, DG Trade, Parlamento Europeo, cancillerías). Publican poco, pero casi todo es relevante.
2. **Búsquedas por palabras clave** en los tres idiomas, por ejemplo:
   - italiano: "accordo UE-Mercosur", "Italia Mercosur", "imprese italiane Brasile/Argentina/Uruguay/Paraguay", "export italiano Brasile", "investimento italiano Argentina", "ratifica Mercosur", "salvaguardie Mercosur"
   - español: "acuerdo Mercosur Unión Europea Italia", "empresa italiana inversión Argentina", "cámara de comercio italiana"
   - portugués: "acordo Mercosul União Europeia Itália", "empresa italiana investimento Brasil", "câmara italiana de comércio"
3. **Cámaras de Comercio Italianas** del Mercosur, **incluida la de Córdoba** (a diferencia de Diario Italia).
4. **Medios con muro de pago** (Il Sole 24 Ore, Valor Econômico): se incluyen con título, síntesis propia y enlace.

Antes de agregar, comprobar que la noticia no esté ya en la semana en curso ni en las semanas anteriores (`public/data/archive/`), por `url` y por tema.

## Secciones (`section`)

Cada noticia tiene **una sola sección**:

| código | sección | regla |
|---|---|---|
| `imp` | Empresas | La protagonista es una empresa con nombre propio. Requiere `flow`. |
| `eco` | Economía y comercio | Habla de un país o de un sector, sin una empresa protagonista: datos, aranceles, cupos, ferias, misiones. |
| `pol` | Política e instituciones | La protagoniza un gobierno o un organismo: ratificaciones, TJUE, Consejo, Parlamentos, cumbres, posiciones de partidos y gremios. Incluye sanidad y normas (salvaguardias, RASFF, EUDR) con `"tags": ["normas"]`. |
| `ana` | Análisis | Estudios, informes y opiniones de think tanks, organismos y académicos. |

## Formato de cada noticia

```json
{
  "id": "slug-unico",
  "section": "imp",
  "lead": true,
  "countries": ["IT", "AR"],
  "flow": { "from": "IT", "to": "AR", "type": "inv" },
  "sectors": ["ener"],
  "tags": [],
  "source": "Nombre del medio",
  "date": "2026-12-09",
  "url": "https://…",
  "title": { "it": "…", "es": "…", "pt": "…" },
  "summary": { "it": "…", "es": "…", "pt": "…" }
}
```

- `countries`: solo `IT`, `UE`, `AR`, `BR`, `UY`, `PY`.
- `flow` (solo en `imp`): `from` y `to` con los mismos códigos; `type` es `exp` (exportación), `inv` (inversión) o `all` (alianza, joint venture, acuerdo comercial entre empresas).
- `sectors` (opcional): `agro`, `ind`, `auto`, `ener`, `serv`.
- `date`: fecha de publicación del artículo original.
- **Una sola noticia de apertura** por semana (`"lead": true`): la más importante. Si llega una más relevante durante la semana, se mueve el `lead`.

## Reglas de escritura

- **Síntesis de 2 o 3 frases (máximo 75 palabras)**, con palabras propias. No copiar frases del artículo ni usar citas largas.
- Solo hechos presentes en el artículo: fechas, lugares, cifras, nombres. Si un dato no está claro, se omite.
- **Neutralidad política**: las posiciones se atribuyen a quien las expresa ("según Confindustria…", "el eurodiputado critica…"), sin juicios de la redacción. Si es posible, se da cuenta también de la posición contraria.
- Títulos breves e informativos, sin signos de exclamación ni clickbait.
- Mantener nombres propios y siglas (EMPA, iTA, TJUE/CGUE, ICE, SACE).

## "Esta semana en 3 líneas" (`summary` de la semana)

Tres frases (máximo 70 palabras por idioma) con lo más importante de la semana hasta el momento. Se reescribe cada día a medida que llegan noticias. Es lo que más "habla" por el portal: tono sobrio, sin adjetivos de valoración.

## Otros datos del sitio

- `public/data/site.json`: franja de estado, cifras, tablero de ratificación y cronología. Actualizar cuando cambie algo (por ejemplo, una votación, el dictamen del TJUE, nuevas cifras oficiales Italia–Mercosur). Cada cifra lleva fuente (`s`), fecha y enlace (`u`).
- `public/data/agenda.json`: próximos eventos (ferias, misiones, votaciones, cumbres) con `date`, `title` en los tres idiomas, `place` y `url`. Solo eventos confirmados en una fuente; el sitio muestra los 5 próximos.
- `public/data/risorse.json`: enlaces útiles. Solo se toca si hay que agregar o corregir un recurso.

## Publicación diaria

1. `python3 scripts/new_week.py` (abre la semana nueva si es lunes o si cambió la semana).
2. Agregar las noticias nuevas a `public/data/news.json`, actualizar `updated` (hora ISO con huso -03:00) y el `summary` de la semana.
3. Copiar `news.json` en `public/data/archive/<semana>.json` (mismo contenido).
4. Verificar: `python3 scripts/validate.py` debe responder `OK`.
5. Commit en `main` y push: Cloudflare publica automáticamente en 1–2 minutos.

## Informe mensual en PDF

El **primer día de cada mes**, después de la actualización del día:

1. `python3 scripts/monthly_pdf.py AAAA-MM` con el **mes anterior**. El script toma de todas las semanas archivadas las noticias con fecha en ese mes, crea tres PDF (IT, ES, PT) en `public/mensile/AAAA-MM/` y actualiza `public/data/mensile.json`.
2. Abrir al menos la primera página de un PDF (por ejemplo con `pdftoppm -r 50 -f 1 -l 1 -png`) y controlar portada y conteos.
3. Incluir `public/mensile/` y `public/data/mensile.json` en el commit.

El envío es automático: cada día a las 12:23 UTC el Worker (`src/worker.js`) revisa `mensile.json` y, si hay un mes todavía no enviado, manda a los suscriptores confirmados el correo con el enlace al PDF en su idioma.
