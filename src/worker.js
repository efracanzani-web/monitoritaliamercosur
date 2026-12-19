// Monitor Italia–Mercosur – Worker per l'abbonamento gratuito al report mensile in PDF.
// Adattato dal Worker di Diario Italia.
//
// Rotte gestite qui (tutto il resto è servito dai file statici in public/):
//   POST /api/subscribe     {email, lang, first_name, last_name, phone, country, city, org, sector}
//   GET  /api/confirm?t=…   conferma l'iscrizione (doppio consenso) e invia l'ultimo PDF
//   GET  /api/unsubscribe?t=…  cancella l'iscrizione e il dato email
//   GET  /mensile/…pdf?t=…  scarica un PDF mensile (solo con il codice di un iscritto confermato)
//   GET  /api/admin/suscriptores.csv  elenco iscritti per l'editore (password: secret ADMIN_PASSWORD)
// Cron giornaliero: se in public/data/mensile.json c'è un mese non ancora inviato,
// manda a tutti gli iscritti confermati l'email con il link al PDF nella loro lingua.
//
// Configurazione (vedi wrangler.jsonc):
//   SUBSCRIBERS     namespace KV (finché manca, l'iscrizione risponde "not_configured")
//   RESEND_API_KEY  secret (wrangler secret put RESEND_API_KEY)
//   ADMIN_PASSWORD  secret per scaricare l'elenco iscritti
//   MAIL_FROM, SITE, MAX_PER_RUN, NOTIFY_EMAIL  variabili

const BRAND = "Monitor Italia–Mercosur";
const LANGS = ["it", "es", "pt"];
const SECTORS = {
  agro: "Agroalimentos", ind: "Industria y maquinaria", auto: "Automotriz", ener: "Energía y minería",
  serv: "Servicios", pub: "Institución pública", cam: "Cámara o asociación", acad: "Academia o investigación",
  media: "Medios", otro: "Particular u otro",
};
const MONTHS = {
  it: ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"],
  es: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
  pt: ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"],
};
const M = {
  it: {
    confirmSubject: "Conferma l'iscrizione al report mensile del Monitor Italia–Mercosur",
    confirmBody: "Grazie per esserti iscritto: all'inizio di ogni mese riceverai un PDF con lo stato dell'accordo UE–Mercosur, le cifre Italia–Mercosur e le notizie più importanti del mese.",
    confirmCta: "Conferma l'iscrizione", ignore: "Se non hai chiesto tu l'iscrizione, ignora questa email: senza conferma non ti scriveremo più.",
    monthSubject: m => `Monitor Italia–Mercosur · ${m}: il report del mese`,
    monthBody: (m, n) => `È pronto il report di ${m}: ${n} notizie su Italia e Mercosur, in un unico PDF.`,
    monthCta: "Scarica il PDF", welcomeSubject: "Iscrizione confermata · Monitor Italia–Mercosur",
    welcomeBody: "Iscrizione confermata. Riceverai il report in PDF all'inizio di ogni mese.", welcomeLast: m => `Intanto ecco l'ultimo report disponibile, ${m}:`,
    unsub: "Cancella l'iscrizione", footer: "Ricevi questa email perché ti sei iscritto su monitoritaliamercosur.org.",
    pageConfirmed: "Iscrizione confermata", pageConfirmedText: "Grazie! Riceverai il report mensile all'inizio di ogni mese. Ti abbiamo inviato un'email di benvenuto.",
    pageUnsub: "Iscrizione cancellata", pageUnsubText: "Non riceverai più email e il tuo indirizzo è stato cancellato.",
    pageInvalid: "Link non valido o scaduto", pageInvalidText: "Il link non è più valido. Puoi iscriverti di nuovo dal sito.",
    pageDenied: "Riservato agli iscritti", pageDeniedText: "Il report mensile è gratuito per chi si iscrive con la propria email. Iscriviti dal sito.",
    back: "Torna al Monitor",
  },
  es: {
    confirmSubject: "Confirme su suscripción al informe mensual del Monitor Italia–Mercosur",
    confirmBody: "Gracias por suscribirse: a principio de cada mes recibirá un PDF con el estado del acuerdo UE–Mercosur, las cifras Italia–Mercosur y las noticias más importantes del mes.",
    confirmCta: "Confirmar la suscripción", ignore: "Si no pidió esta suscripción, ignore este email: sin confirmación no volveremos a escribirle.",
    monthSubject: m => `Monitor Italia–Mercosur · ${m}: el informe del mes`,
    monthBody: (m, n) => `Ya está listo el informe de ${m}: ${n} noticias sobre Italia y el Mercosur, en un solo PDF.`,
    monthCta: "Descargar el PDF", welcomeSubject: "Suscripción confirmada · Monitor Italia–Mercosur",
    welcomeBody: "Suscripción confirmada. Recibirá el informe en PDF a principio de cada mes.", welcomeLast: m => `Mientras tanto, aquí tiene el último informe disponible, ${m}:`,
    unsub: "Cancelar la suscripción", footer: "Recibe este email porque se suscribió en monitoritaliamercosur.org.",
    pageConfirmed: "Suscripción confirmada", pageConfirmedText: "¡Gracias! Recibirá el informe mensual a principio de cada mes. Le enviamos un email de bienvenida.",
    pageUnsub: "Suscripción cancelada", pageUnsubText: "No recibirá más emails y su dirección fue borrada.",
    pageInvalid: "Enlace no válido o vencido", pageInvalidText: "El enlace ya no es válido. Puede suscribirse de nuevo desde el sitio.",
    pageDenied: "Reservado a suscriptores", pageDeniedText: "El informe mensual es gratuito para quien se suscribe con su email. Suscríbase desde el sitio.",
    back: "Volver al Monitor",
  },
  pt: {
    confirmSubject: "Confirme sua inscrição no relatório mensal do Monitor Itália–Mercosul",
    confirmBody: "Obrigado por se inscrever: no início de cada mês você receberá um PDF com o estado do acordo UE–Mercosul, os números Itália–Mercosul e as notícias mais importantes do mês.",
    confirmCta: "Confirmar a inscrição", ignore: "Se você não pediu esta inscrição, ignore este email: sem confirmação não voltaremos a escrever.",
    monthSubject: m => `Monitor Itália–Mercosul · ${m}: o relatório do mês`,
    monthBody: (m, n) => `Está pronto o relatório de ${m}: ${n} notícias sobre Itália e Mercosul, em um único PDF.`,
    monthCta: "Baixar o PDF", welcomeSubject: "Inscrição confirmada · Monitor Itália–Mercosul",
    welcomeBody: "Inscrição confirmada. Você receberá o relatório em PDF no início de cada mês.", welcomeLast: m => `Enquanto isso, aqui está o último relatório disponível, ${m}:`,
    unsub: "Cancelar a inscrição", footer: "Você recebe este email porque se inscreveu em monitoritaliamercosur.org.",
    pageConfirmed: "Inscrição confirmada", pageConfirmedText: "Obrigado! Você receberá o relatório mensal no início de cada mês. Enviamos um email de boas-vindas.",
    pageUnsub: "Inscrição cancelada", pageUnsubText: "Você não receberá mais emails e seu endereço foi apagado.",
    pageInvalid: "Link inválido ou expirado", pageInvalidText: "O link não é mais válido. Você pode se inscrever de novo pelo site.",
    pageDenied: "Exclusivo para inscritos", pageDeniedText: "O relatório mensal é gratuito para quem se inscreve com o próprio email. Inscreva-se pelo site.",
    back: "Voltar ao Monitor",
  },
};

const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/;
const PENDING_TTL = 7 * 24 * 3600; // le iscrizioni non confermate scadono dopo 7 giorni

const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pickLang = l => (LANGS.includes(l) ? l : "it");
const monthName = (month, lang) => {
  const [y, m] = month.split("-").map(Number);
  const n = MONTHS[lang][m - 1];
  const cap = n[0].toUpperCase() + n.slice(1);
  return lang === "es" || lang === "pt" ? `${cap} de ${y}` : `${cap} ${y}`;
};
const newToken = () => {
  const b = new Uint8Array(24);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

function page(env, lang, title, text, status = 200) {
  const t = M[lang];
  const body = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · ${BRAND}</title><meta name="robots" content="noindex">
<style>:root{--paper:#f6f7f9;--surface:#fff;--ink:#15202e;--muted:#5a6575;--accent:#0C2A4D}
@media (prefers-color-scheme:dark){:root{--paper:#10151c;--surface:#171e27;--ink:#e8ecf1;--muted:#9aa5b3;--accent:#8cc2f2}}
body{margin:0;background:var(--paper);color:var(--ink);font:17px/1.55 "Helvetica Neue",Arial,sans-serif}
.tri{display:flex;height:6px}.tri span{flex:1}.tri span:nth-child(1){background:#0b6b45}.tri span:nth-child(2){background:#fff}.tri span:nth-child(3){background:#b3122b}
main{max-width:560px;margin:12vh auto;padding:28px 24px;background:var(--surface);border-radius:10px}
h1{font:700 1.8rem/1.2 Georgia,serif;margin:0 0 12px}p{margin:0 0 18px;color:var(--muted)}a{color:var(--accent);font-weight:600}</style></head>
<body><div class="tri"><span></span><span></span><span></span></div><main><h1>${esc(title)}</h1><p>${esc(text)}</p>
<a href="${env.SITE}/">${esc(t.back)}</a></main></body></html>`;
  return new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

function mailHtml(lang, intro, cta, href, unsubHref, extra = "") {
  const t = M[lang];
  return `<!DOCTYPE html><html lang="${lang}"><body style="margin:0;background:#f6f7f9;font-family:Helvetica,Arial,sans-serif;color:#15202e">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:8px;overflow:hidden">
<tr><td style="height:6px;background:linear-gradient(90deg,#0b6b45 33%,#ffffff 33%,#ffffff 66%,#b3122b 66%)"></td></tr>
<tr><td style="padding:28px 28px 8px;font:600 24px Georgia,serif;color:#0C2A4D">${BRAND}</td></tr>
<tr><td style="padding:8px 28px 4px;font-size:16px;line-height:1.55">${esc(intro)}</td></tr>
${extra ? `<tr><td style="padding:8px 28px 4px;font-size:16px;line-height:1.55">${esc(extra)}</td></tr>` : ""}
${href ? `<tr><td style="padding:18px 28px 26px"><a href="${esc(href)}" style="display:inline-block;background:#0C2A4D;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:6px">${esc(cta)}</a></td></tr>` : ""}
<tr><td style="padding:16px 28px 24px;border-top:1px solid #d9dde3;font-size:12px;color:#5a6575;line-height:1.5">${esc(t.footer)}${unsubHref ? ` <a href="${esc(unsubHref)}" style="color:#5a6575">${esc(t.unsub)}</a>` : ""}</td></tr>
</table></td></tr></table></body></html>`;
}

async function resend(env, path, payload) {
  if (!env.RESEND_API_KEY) throw new Error("RESEND_API_KEY non configurata");
  const r = await fetch("https://api.resend.com" + path, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${await r.text()}`);
  return r.json();
}

function monthlyMessage(env, email, rec, entry) {
  const lang = pickLang(rec.lang);
  const t = M[lang];
  const name = monthName(entry.month, lang);
  const file = entry.files[lang] || entry.files.it;
  const href = `${env.SITE}${file}?t=${rec.token}`;
  const unsub = `${env.SITE}/api/unsubscribe?t=${rec.token}`;
  return {
    from: env.MAIL_FROM, to: [email], subject: t.monthSubject(name),
    html: mailHtml(lang, t.monthBody(name, entry.stories), t.monthCta, href, unsub),
    text: `${t.monthBody(name, entry.stories)}\n\n${t.monthCta}: ${href}\n\n${t.footer} ${t.unsub}: ${unsub}`,
    headers: { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
}

async function latestMonth(env) {
  const r = await env.ASSETS.fetch(new Request(`${env.SITE}/data/mensile.json`));
  if (!r.ok) return null;
  const d = await r.json();
  return (d.months || [])[0] || null;
}

// I metadati KV (max 1024 byte) contengono tutto il profilo, così l'elenco e
// l'invio mensile si leggono con una sola chiamata list() senza leggere ogni chiave.
function meta(rec) {
  const m = { lang: rec.lang, token: rec.token, status: rec.status, cr: rec.created };
  for (const k of ["fn", "ln", "ph", "co", "ci", "or", "se", "confirmed"]) if (rec[k]) m[k === "confirmed" ? "cf" : k] = rec[k];
  return m;
}

function safeEqual(a, b) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}

async function exportCsv(request, env) {
  const deny = () => new Response(BRAND + ": accesso riservato", {
    status: 401, headers: { "WWW-Authenticate": 'Basic realm="Monitor Italia-Mercosur suscriptores", charset="UTF-8"', "cache-control": "no-store" },
  });
  if (!env.ADMIN_PASSWORD) return new Response("ADMIN_PASSWORD non configurata", { status: 503 });
  const auth = request.headers.get("Authorization") || "";
  if (!auth.startsWith("Basic ")) return deny();
  let pass = "";
  try { pass = new TextDecoder().decode(Uint8Array.from(atob(auth.slice(6)), c => c.charCodeAt(0))).split(":").slice(1).join(":"); } catch { return deny(); }
  if (!safeEqual(pass, env.ADMIN_PASSWORD)) return deny();

  let names = null;
  try { names = new Intl.DisplayNames(["es"], { type: "region" }); } catch {}
  const country = c => { if (!c) return ""; try { return (names && names.of(c)) || c; } catch { return c; } };
  const date = ms => (ms ? new Date(ms).toISOString().slice(0, 16).replace("T", " ") : "");
  const cell = v => {
    if (v && v.raw) return `"${v.raw.replace(/"/g, '""')}"`;
    let t = String(v ?? "");
    if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; // evita formule quando si apre in Excel
    return /[";\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const rows = [["Email", "Nombre", "Apellido", "Celular", "País", "Código país", "Ciudad", "Empresa u organización", "Sector", "Idioma PDF", "Estado", "Registro (UTC)", "Confirmación (UTC)"]];
  let cursor;
  do {
    const res = await env.SUBSCRIBERS.list({ prefix: "sub:", cursor });
    for (const k of res.keys) {
      const m = k.metadata || {};
      // il cellulare (già validato: solo cifre, spazi, + ( ) . -) esce come testo, perché Excel non lo trasformi in numero
      const phone = m.ph && /^[\d\s().+-]+$/.test(m.ph) ? { raw: `="${m.ph}"` } : m.ph;
      rows.push([k.name.slice(4), m.fn, m.ln, phone, country(m.co), m.co, m.ci, m.or, SECTORS[m.se] || m.se, (m.lang || "").toUpperCase(),
        m.status === "confirmed" ? "confirmado" : "pendiente", date(m.cr), date(m.cf)]);
    }
    cursor = res.list_complete ? undefined : res.cursor;
  } while (cursor);
  const csv = "﻿" + rows.map(r => r.map(cell).join(";")).join("\r\n") + "\r\n";
  const day = new Date().toISOString().slice(0, 10);
  return new Response(csv, { headers: {
    "content-type": "text/csv; charset=utf-8", "cache-control": "no-store",
    "content-disposition": `attachment; filename="monitoritaliamercosur-suscriptores-${day}.csv"`,
  } });
}

async function subscribe(request, env) {
  let data;
  try { data = await request.json(); } catch { return json({ ok: false, error: "bad_request" }, 400); }
  if (data.website) return json({ ok: true }); // campo trappola compilato: è un bot
  const email = String(data.email || "").trim().toLowerCase();
  const lang = pickLang(data.lang);
  if (email.length > 254 || !EMAIL_RE.test(email)) return json({ ok: false, error: "invalid_email" }, 400);
  const clean = (v, n) => String(v || "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
  const profile = {
    fn: clean(data.first_name, 60), ln: clean(data.last_name, 60),
    ph: clean(data.phone, 30), co: clean(data.country, 3).toUpperCase(), ci: clean(data.city, 80),
    or: clean(data.org, 100), se: clean(data.sector, 10),
  };
  if (!profile.fn || !profile.ln || !profile.ci || !SECTORS[profile.se]) return json({ ok: false, error: "missing_fields" }, 400);
  if (!/^[A-Z]{2}$/.test(profile.co)) return json({ ok: false, error: "missing_fields" }, 400);
  const digits = profile.ph.replace(/\D/g, "");
  if (!/^\+?[\d\s().-]+$/.test(profile.ph) || digits.length < 6 || digits.length > 16) return json({ ok: false, error: "invalid_phone" }, 400);

  const key = `sub:${email}`;
  const existing = await env.SUBSCRIBERS.get(key, "json");
  if (existing && existing.status === "confirmed") return json({ ok: true, status: "already" });
  if (existing && existing.status === "pending" && Date.now() - existing.created < 10 * 60 * 1000) {
    return json({ ok: true, status: "pending" }); // evita invii ripetuti a raffica
  }
  if (existing) await env.SUBSCRIBERS.delete(`tok:${existing.token}`);

  const token = newToken();
  const rec = { lang, token, status: "pending", created: Date.now(), ...profile };
  await env.SUBSCRIBERS.put(key, JSON.stringify(rec), { metadata: meta(rec), expirationTtl: PENDING_TTL });
  await env.SUBSCRIBERS.put(`tok:${token}`, email, { expirationTtl: PENDING_TTL });

  const t = M[lang];
  const href = `${env.SITE}/api/confirm?t=${token}`;
  try {
    await resend(env, "/emails", {
      from: env.MAIL_FROM, to: [email], subject: t.confirmSubject,
      html: mailHtml(lang, t.confirmBody, t.confirmCta, href, null, t.ignore),
      text: `${t.confirmBody}\n\n${t.confirmCta}: ${href}\n\n${t.ignore}`,
    });
  } catch (e) {
    console.error("confirm mail", e.message);
    return json({ ok: false, error: "mail_failed" }, 502);
  }
  return json({ ok: true, status: "sent" });
}

async function emailForToken(env, token) {
  if (!token || token.length > 64) return null;
  const email = await env.SUBSCRIBERS.get(`tok:${token}`);
  if (!email) return null;
  const rec = await env.SUBSCRIBERS.get(`sub:${email}`, "json");
  if (!rec || rec.token !== token) return null;
  return { email, rec };
}

async function confirm(url, env) {
  const found = await emailForToken(env, url.searchParams.get("t"));
  const qlang = pickLang(url.searchParams.get("l"));
  if (!found) return page(env, qlang, M[qlang].pageInvalid, M[qlang].pageInvalidText, 404);
  const { email, rec } = found;
  const lang = pickLang(rec.lang);
  if (rec.status !== "confirmed") {
    rec.status = "confirmed";
    rec.confirmed = Date.now();
    await env.SUBSCRIBERS.put(`sub:${email}`, JSON.stringify(rec), { metadata: meta(rec) });
    await env.SUBSCRIBERS.put(`tok:${rec.token}`, email);
    const t = M[lang];
    const entry = await latestMonth(env).catch(() => null);
    const unsub = `${env.SITE}/api/unsubscribe?t=${rec.token}`;
    const href = entry ? `${env.SITE}${entry.files[lang] || entry.files.it}?t=${rec.token}` : null;
    const extra = entry ? t.welcomeLast(monthName(entry.month, lang)) : "";
    await resend(env, "/emails", {
      from: env.MAIL_FROM, to: [email], subject: t.welcomeSubject,
      html: mailHtml(lang, t.welcomeBody, t.monthCta, href, unsub, extra),
      text: `${t.welcomeBody}\n${extra}${href ? "\n" + href : ""}\n\n${t.unsub}: ${unsub}`,
      headers: { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    }).catch(e => console.error("welcome mail", e.message));
  }
  return page(env, lang, M[lang].pageConfirmed, M[lang].pageConfirmedText);
}

async function unsubscribe(url, env, oneClick) {
  const found = await emailForToken(env, url.searchParams.get("t"));
  const qlang = pickLang(url.searchParams.get("l"));
  if (!found) return oneClick ? new Response(null, { status: 200 }) : page(env, qlang, M[qlang].pageInvalid, M[qlang].pageInvalidText, 404);
  const { email, rec } = found;
  await env.SUBSCRIBERS.delete(`sub:${email}`);
  await env.SUBSCRIBERS.delete(`tok:${rec.token}`);
  if (oneClick) return new Response(null, { status: 200 });
  const lang = pickLang(rec.lang);
  return page(env, lang, M[lang].pageUnsub, M[lang].pageUnsubText);
}

async function servePdf(request, url, env) {
  const found = await emailForToken(env, url.searchParams.get("t"));
  if (!found || found.rec.status !== "confirmed") {
    const m = url.pathname.match(/-([a-z]{2})\.pdf$/);
    const lang = pickLang(m && m[1]);
    return page(env, lang, M[lang].pageDenied, M[lang].pageDeniedText, 403);
  }
  const asset = await env.ASSETS.fetch(new Request(new URL(url.pathname, url.origin), request));
  const res = new Response(asset.body, asset);
  res.headers.set("cache-control", "private, no-store");
  res.headers.set("x-robots-tag", "noindex");
  return res;
}

// Invio mensile: riprende da dove si era fermato (cursore in KV) se il limite
// giornaliero del servizio email o un errore interrompono l'invio.
async function sendMonthly(env) {
  const entry = await latestMonth(env);
  if (!entry) return;
  const doneKey = `sent:${entry.month}`;
  if (await env.SUBSCRIBERS.get(doneKey)) return;
  const cursorKey = `cursor:${entry.month}`;
  const after = (await env.SUBSCRIBERS.get(cursorKey)) || "";
  const max = Number(env.MAX_PER_RUN || 95);

  const queue = [];
  let listCursor;
  do {
    const res = await env.SUBSCRIBERS.list({ prefix: "sub:", cursor: listCursor });
    for (const k of res.keys) {
      if (k.name > after && k.metadata && k.metadata.status === "confirmed") queue.push(k);
    }
    listCursor = res.list_complete ? undefined : res.cursor;
  } while (listCursor);
  queue.sort((a, b) => (a.name < b.name ? -1 : 1));

  const batch = queue.slice(0, max);
  for (let i = 0; i < batch.length; i += 100) {
    const chunk = batch.slice(i, i + 100);
    const msgs = chunk.map(k => monthlyMessage(env, k.name.slice(4), k.metadata, entry));
    await resend(env, "/emails/batch", msgs);
    await env.SUBSCRIBERS.put(cursorKey, chunk[chunk.length - 1].name, { expirationTtl: 60 * 24 * 3600 });
  }
  if (queue.length <= max) {
    await env.SUBSCRIBERS.put(doneKey, JSON.stringify({ at: new Date().toISOString() }));
    await env.SUBSCRIBERS.delete(cursorKey);
  }
  console.log(`mensile ${entry.month}: inviate ${batch.length}, restanti ${Math.max(0, queue.length - max)}`);
}

// Avviso all'editore quando gli iscritti confermati si avvicinano al limite
// del piano gratuito di Resend (100 email al giorno). Un solo avviso per soglia.
const QUOTA_ALERTS = [
  [80, n => `Monitor Italia–Mercosur (informe mensual) ya tiene ${n} suscriptores confirmados. El plan gratuito de Resend permite 100 emails por día: cuando se supere ese número, el envío del PDF mensual se repartirá automáticamente en varios días (95 por día). Si prefieres que todos lo reciban el mismo día, conviene pasar al plan pago de Resend (Pro) y luego avisar para subir MAX_PER_RUN.`],
  [100, n => `Monitor Italia–Mercosur (informe mensual) superó los 100 suscriptores confirmados (${n}). Con el plan gratuito de Resend, el PDF mensual ya no llega a todos el mismo día: el envío se reparte en varios días (95 por día). Para enviarlo en un solo día, pasa al plan Pro de Resend (resend.com → Settings → Billing) y pide subir MAX_PER_RUN en la configuración del Worker.`],
];

async function checkQuota(env) {
  if (!env.NOTIFY_EMAIL) return;
  let n = 0, cursor;
  do {
    const res = await env.SUBSCRIBERS.list({ prefix: "sub:", cursor });
    n += res.keys.filter(k => k.metadata && k.metadata.status === "confirmed").length;
    cursor = res.list_complete ? undefined : res.cursor;
  } while (cursor);
  for (const [limit, text] of QUOTA_ALERTS) {
    if (n < limit || (await env.SUBSCRIBERS.get(`alert:${limit}`))) continue;
    await resend(env, "/emails", {
      from: env.MAIL_FROM, to: [env.NOTIFY_EMAIL],
      subject: `Monitor Italia–Mercosur: ${n} suscriptores, revisar plan de Resend`,
      text: text(n), html: mailHtml("es", text(n), null, null, null),
    });
    await env.SUBSCRIBERS.put(`alert:${limit}`, new Date().toISOString());
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const p = url.pathname;
    if (!env.SUBSCRIBERS && (p.startsWith("/api/") || p.startsWith("/mensile/"))) {
      return json({ ok: false, error: "not_configured" }, 503);
    }
    try {
      if (p === "/api/subscribe" && request.method === "POST") return await subscribe(request, env);
      if (p === "/api/confirm") return await confirm(url, env);
      if (p === "/api/unsubscribe") return await unsubscribe(url, env, request.method === "POST");
      if (p === "/api/admin/suscriptores.csv") return await exportCsv(request, env);
      if (p.startsWith("/mensile/")) return await servePdf(request, url, env);
      if (p.startsWith("/api/")) return json({ ok: false, error: "not_found" }, 404);
    } catch (e) {
      console.error(p, e.message);
      return json({ ok: false, error: "server_error" }, 500);
    }
    return env.ASSETS.fetch(request);
  },
  async scheduled(event, env, ctx) {
    if (!env.SUBSCRIBERS) return;
    ctx.waitUntil(sendMonthly(env));
    ctx.waitUntil(checkQuota(env).catch(e => console.error("quota", e.message)));
  },
};
