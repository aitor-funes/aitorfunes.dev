/**
 * Cloudflare Pages Function: POST /api/contact
 * Receives the 3-step brief, verifies Turnstile (if configured), then
 * emails it via Resend and/or forwards it to a webhook (e.g. n8n on Begonia).
 *
 * Env vars: TURNSTILE_SECRET_KEY, RESEND_API_KEY, CONTACT_TO_EMAIL,
 * CONTACT_FROM_EMAIL, CONTACT_WEBHOOK_URL (all optional, but set at least
 * one delivery channel or the brief is rejected).
 */
interface Env {
  TURNSTILE_SECRET_KEY?: string;
  RESEND_API_KEY?: string;
  CONTACT_TO_EMAIL?: string;
  CONTACT_FROM_EMAIL?: string;
  CONTACT_WEBHOOK_URL?: string;
}

type Ctx = { request: Request; env: Env; waitUntil?: (p: Promise<unknown>) => void };

const NEEDS = ['web', 'app', 'automatizacion', 'hardware', 'otro'];
const CHANNELS = ['email', 'llamada', 'whatsapp'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });

const str = (f: FormData, k: string, max: number) => String(f.get(k) ?? '').trim().slice(0, max);

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const makeRef = () => {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1679616; // 36^4
  return `MSG-${n.toString(36).toUpperCase().padStart(4, '0')}`;
};

export const onRequestPost = async ({ request, env, waitUntil }: Ctx): Promise<Response> => {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ ok: false, error: 'Formato de envío no válido.' }, 400);
  }

  // Honeypot: pretend success so bots learn nothing
  if (str(form, 'website', 200)) return json({ ok: true, ref: makeRef() });

  const en = str(form, 'lang', 5) === 'en';
  const M = en
    ? {
        more: 'Tell me a bit more about the context (at least 20 characters).', name: 'Your name is missing.', email: 'Please check the email.',
        consent: 'I need your consent to be able to reply.', bot: "I couldn't verify you're not a bot. Reload and try again.",
        notReady: 'The form is not set up yet. Email me instead.', failed: "The message couldn't be delivered. Try later or email me.",
        ackSubject: (r: string) => `Message received · ${r}`,
        ackText: (n: string, r: string) => `Hi ${n},\n\nI've received your message. Your reference is ${r}.\nI'll reply as soon as I can.\n\nAitor Funes\naitorfunes.dev`,
      }
    : {
        more: 'Cuéntame un poco más del contexto (mínimo 20 caracteres).', name: 'Falta tu nombre.', email: 'Revisa el email.',
        consent: 'Necesito tu consentimiento para poder responderte.', bot: 'No he podido verificar que no eres un bot. Recarga e inténtalo de nuevo.',
        notReady: 'El formulario aún no está configurado. Escríbeme por email.', failed: 'No se pudo entregar el mensaje. Inténtalo más tarde o escríbeme por email.',
        ackSubject: (r: string) => `Mensaje recibido · ${r}`,
        ackText: (n: string, r: string) => `Hola ${n},\n\nHe recibido tu mensaje. Tu referencia es ${r}.\nTe respondo lo antes posible.\n\nAitor Funes\naitorfunes.dev`,
      };

  const brief = {
    need: str(form, 'need', 40),
    message: str(form, 'message', 4000),
    deadline: str(form, 'deadline', 120),
    budget: str(form, 'budget', 120),
    name: str(form, 'name', 120),
    email: str(form, 'email', 200),
    company: str(form, 'company', 120),
    channel: str(form, 'channel', 20),
    consent: form.get('consent') === 'yes',
  };

  if (!NEEDS.includes(brief.need)) brief.need = 'otro';
  if (!CHANNELS.includes(brief.channel)) brief.channel = 'email';
  if (brief.message.length < 20) return json({ ok: false, error: M.more }, 422);
  if (!brief.name) return json({ ok: false, error: M.name }, 422);
  if (!EMAIL_RE.test(brief.email)) return json({ ok: false, error: M.email }, 422);
  if (!brief.consent) return json({ ok: false, error: M.consent }, 422);

  if (env.TURNSTILE_SECRET_KEY) {
    const token = str(form, 'cf-turnstile-response', 2048);
    const verify = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({
        secret: env.TURNSTILE_SECRET_KEY,
        response: token,
        remoteip: request.headers.get('CF-Connecting-IP') ?? '',
      }),
    });
    const result = (await verify.json().catch(() => ({}))) as { success?: boolean };
    if (!result.success) return json({ ok: false, error: M.bot }, 403);
  }

  const ref = makeRef();
  const at = new Date().toISOString();
  const deliveries: Promise<Response>[] = [];

  if (env.RESEND_API_KEY && env.CONTACT_TO_EMAIL && env.CONTACT_FROM_EMAIL) {
    const rows = [
      ['Referencia', ref], ['Necesita', brief.need], ['Nombre', brief.name], ['Email', brief.email],
      ['Empresa', brief.company || '—'], ['Canal', brief.channel], ['Plazo', brief.deadline || '—'],
      ['Presupuesto', brief.budget || '—'],
    ];
    const html = `<table>${rows.map(([k, v]) => `<tr><td><b>${k}</b></td><td>${escapeHtml(v)}</td></tr>`).join('')}</table>
      <p style="white-space:pre-wrap">${escapeHtml(brief.message)}</p>`;
    deliveries.push(
      fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          from: env.CONTACT_FROM_EMAIL,
          to: [env.CONTACT_TO_EMAIL],
          reply_to: brief.email,
          subject: `[${ref}] Nuevo briefing · ${brief.need} · ${brief.name}${en ? ' · EN' : ''}`,
          html,
        }),
      }),
    );
    // Confirmation to the sender with their reference (best effort, not counted as delivery).
    // waitUntil keeps the Worker alive until it is sent; it fails harmlessly while the sender
    // domain is not verified in Resend.
    waitUntil?.(fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: env.CONTACT_FROM_EMAIL,
        to: [brief.email],
        reply_to: env.CONTACT_TO_EMAIL,
        subject: M.ackSubject(ref),
        text: M.ackText(brief.name, ref),
      }),
    }).catch(() => undefined));
  }

  if (env.CONTACT_WEBHOOK_URL) {
    deliveries.push(
      fetch(env.CONTACT_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ref, at, ...brief }),
      }),
    );
  }

  if (deliveries.length === 0) {
    return json({ ok: false, error: M.notReady }, 503);
  }

  const results = await Promise.allSettled(deliveries);
  const delivered = results.some((r) => r.status === 'fulfilled' && r.value.ok);
  if (!delivered) return json({ ok: false, error: M.failed }, 502);

  return json({ ok: true, ref });
};

export const onRequest = (): Response => json({ ok: false, error: 'Método no permitido.' }, 405);
