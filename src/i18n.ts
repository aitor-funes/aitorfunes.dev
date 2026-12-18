/**
 * Languages: Spanish (default, no prefix) and English (/en).
 * Routes and interface text live here; case studies are MDX per language
 * (src/content/proyectos/es|en) and the privacy page has both versions inline.
 */
export const langs = ['es', 'en'] as const;
export type Lang = (typeof langs)[number];

/** Current language from Astro's i18n routing. */
export const getLang = (astro: { currentLocale?: string }): Lang => (astro.currentLocale === 'en' ? 'en' : 'es');

type Route = { kind: 'home' } | { kind: 'privacy' } | { kind: 'case'; slug: string };

export const path = (lang: Lang, r: Route): string => {
  const en = lang === 'en';
  if (r.kind === 'home') return en ? '/en' : '/';
  if (r.kind === 'privacy') return en ? '/en/privacy' : '/privacidad';
  return en ? `/en/projects/${r.slug}` : `/proyectos/${r.slug}`;
};

/** Link to a section of the home page (ids are the same in both languages). */
export const section = (lang: Lang, id: string, onHome: boolean) => (onHome ? `#${id}` : lang === 'en' ? `/en#${id}` : `/#${id}`);

/** Which route a URL is, so the language switch can point to the same page in the other language. */
export const routeOf = (pathname: string): Route => {
  const p = pathname.replace(/\.html$/, '').replace(/\/index$/, '').replace(/\/$/, '') || '/';
  const m = p.match(/\/(?:en\/projects|proyectos)\/([\w-]+)$/);
  if (m) return { kind: 'case', slug: m[1] };
  if (/\/(?:privacidad|privacy)$/.test(p)) return { kind: 'privacy' };
  return { kind: 'home' };
};

/** Project MDX ids are "<lang>/<slug>". */
export const splitId = (id: string): { lang: Lang; slug: string } => {
  const [l, ...rest] = id.split('/');
  return { lang: l === 'en' ? 'en' : 'es', slug: rest.join('/') };
};

export const ui = {
  es: {
    locale: 'es-ES',
    ogLocale: 'es_ES',
    title: 'Aitor Funes · Webs, apps y sistemas a medida',
    description: 'Webs, aplicaciones y sistemas a medida para negocios: menos trabajo manual, más control y equipos que vuelven a servir.',
    personDescription: 'Desarrollo de webs, aplicaciones y sistemas a medida para negocios: automatización, sistemas propios y reutilización de equipos.',
    knowsAbout: ['Desarrollo web', 'Automatización', 'Autoalojamiento', 'Android', 'Hardware'],
    skip: 'Saltar al contenido',
    nav: { label: 'Principal', home: 'Aitor Funes, inicio', inicio: 'Inicio', sobre: 'Sobre mí', trabajo: 'Proyectos', servicios: 'Servicios', contacto: 'Contacto' },
    switchTo: 'EN',
    switchLabel: 'Read in English',
    theme: { toLight: 'Cambiar a tema claro', toDark: 'Cambiar a tema oscuro' },
    hero: { kicker: 'Aitor Funes · portfolio', title: ['Webs, apps y sistemas', 'a medida.'], sub: 'Soy Aitor. Diseño y construyo cosas que funcionan de verdad: para negocios de mi zona y por mi cuenta.', cta: 'Ver proyectos', work: 'Hablemos', drag: 'Arrastra el logo para girarlo', tap: 'Toca el logo' },
    about: {
      heading: 'Sobre mí',
      file: 'sobre-mi.txt',
      folder: 'proyectos',
      placeholder: 'o escribe aquí (prueba con help)',
      lead: 'Hola, soy Aitor Funes. Hago webs, aplicaciones y sistemas a medida, y aquí reúno lo que he construido: trabajos para negocios reales y proyectos propios que siguen en marcha.',
      p2: 'Me muevo entre el desarrollo web, los sistemas y el hardware. Me gusta darles una segunda vida a las cosas: un equipo viejo convertido en servidor 24/7, un proceso repetitivo resuelto con automatización o una idea suelta transformada en una aplicación real.',
      rulesBefore: 'Mis tres reglas: ',
      rules: 'funcional, limpio y cuidado',
      rulesAfter: '. Analizo, comparo opciones y sigo con la más sólida hasta tener algo estable.',
    },
    work: {
      title: 'Proyectos reales',
      intro: 'Trabajos en uso en negocios de la zona y proyectos propios. Abre cualquiera para ver qué problema resuelve y cómo.',
    },
    services: {
      title: 'Cómo puedo ayudarte',
      claim: 'Sin paquetes cerrados: me cuentas qué necesitas y te digo cómo lo haría y cuánto costaría.',
      proof: 'Ejemplo',
      items: {
        'A-01': 'Webs y aplicaciones a medida',
        'A-02': 'Automatizar tareas repetitivas',
        'A-03': 'Sistemas privados en tu propio equipo',
        'A-04': 'Pantallas, kioscos y equipos reaprovechados',
      } as Record<string, string>,
      desc: {
        'A-01': 'Una web que atraiga clientes o una aplicación hecha para tu forma de trabajar.',
        'A-02': 'Facturas, avisos, informes: lo que hoy haces a mano, que se haga solo.',
        'A-03': 'Herramientas que funcionan en tu oficina, con tus datos sin salir de ella.',
        'A-04': 'Le doy un uso nuevo a pantallas, tabletas o equipos que ya tienes.',
      } as Record<string, string>,
    },
    contact: {
      title: '¿Hablamos de tu proyecto?',
      intro: 'Cuéntame qué necesitas. Te respondo con una orientación y, si encaja, un presupuesto sin compromiso. Tres pasos, dos minutos.',
      introDirect: 'Cuéntame qué necesitas por email: qué pasa ahora y qué te gustaría conseguir. Te respondo con una orientación y, si encaja, un presupuesto sin compromiso.',
      writeMe: 'Escríbeme un email', copy: 'copiar', copied: 'copiado ✓', mailSubject: 'Proyecto desde aitorfunes.dev',
      received: 'Mensaje enviado',
      receivedNote: (t: string) => `Te llegará un email con tu referencia. Respondo en ${t}.`,
      again: 'Enviar otra',
      step1: '01 · ¿Qué necesitas?',
      needs: [['web', 'Web'], ['app', 'App'], ['automatizacion', 'Automatización'], ['hardware', 'Hardware'], ['otro', 'Otro']] as [string, string][],
      step2: '02 · Cuéntame el contexto',
      message: 'Qué pasa ahora y qué te gustaría conseguir',
      deadline: 'Plazo orientativo',
      budget: 'Presupuesto en mente (opcional)',
      step3: '03 · ¿Cómo te contacto?',
      name: 'Nombre',
      email: 'Email',
      company: 'Empresa (opcional)',
      channel: 'Canal preferido',
      channels: [['email', 'Email'], ['llamada', 'Llamada'], ['whatsapp', 'WhatsApp']] as [string, string][],
      consent: ['Acepto la ', 'política de privacidad', ' y que use estos datos solo para responderte.'],
      submit: 'Enviar mensaje',
      alt: '¿Prefieres el email?',
      community: { title: 'Comunidad Memorioso', text: 'Mi servidor de Discord: proyectos, pruebas y charla. Pásate.', cta: 'Unirme en Discord' },
    },
    footer: {
      contact: 'Contacto', reply: (t: string) => `Respondo en ${t}`, clock: 'Hora en España',
      links: 'Enlaces', privacy: 'Privacidad', made: 'Diseñado y construido por Aitor Funes',
    },
    case: {
      back: '← Todos los proyectos', spec: { client: 'Cliente', year: 'Año', status: 'Estado', env: 'Funciona en' },
      chapters: 'Capítulos', next: 'Siguiente proyecto', related: 'Servicios relacionados',
      briefLabel: 'En resumen', brief: ['El problema', 'Lo que hice', 'El resultado'],
      cta: '¿Tienes algo parecido entre manos?', ctaBtn: 'Cuéntamelo', demo: 'Ver demo', repo: 'Repositorio',
      status: { 'en producción': 'en uso', clasificado: 'clasificado', 'en desarrollo': 'en desarrollo', publicado: 'publicado', 'hardware reborn': 'hardware reborn' } as Record<string, string>,
    },
    visual: {
      note: 'ilustración · no es una captura',
      kioskLabel: 'Ilustración del kiosco: reposo con promociones, toque y navegación',
      kioskStates: ['reposo', 'toque', 'navegación'],
      kioskCta: 'toca para empezar',
      aiLabel: 'Ilustración del sistema: documento escaneado, datos personales tachados, análisis con MedGemma en local e informe, sin guardar nada',
      aiFile: 'ficha.pdf', aiModel: 'modelo local', aiReport: 'informe RGPD',
      aiTags: [['RAM', 'volátil'], ['disco', '0 B escritos'], ['red', 'sin conexión externa']] as [string, string][],
      ledgerLabel: 'Recreación del gestor: una factura nueva con número automático, aviso de cobro y factura cobrada; los datos son ficticios',
      ledgerBilled: 'Facturado este mes', ledgerPending: 'Pendiente de cobro', ledgerVat: 'IVA del trimestre',
      ledgerDue: 'Pendiente', ledgerPaid: 'Cobrada', ledgerToast: '🔔 1 factura vence en 3 días',
      ledgerSteps: ['factura con número automático', 'aviso de cobro', 'cobrada y trimestre al día'],
      ledgerNote: 'recreación · datos ficticios',
    },
    notFound: { title: '404 · Página no encontrada · Aitor Funes', h1: '404 · Página no encontrada', p: 'Esta página no existe o se ha movido.', back: 'Volver al inicio', alt: 'Emblema AF-01' },
  },
  en: {
    locale: 'en-GB',
    ogLocale: 'en_GB',
    title: 'Aitor Funes · Websites, apps and systems, made to measure',
    description: 'Custom websites, apps and systems for businesses: less manual work, more control and old equipment put back to use.',
    personDescription: 'Custom websites, apps and systems for businesses: automation, in-house systems and equipment reuse.',
    knowsAbout: ['Web development', 'Automation', 'Self-hosting', 'Android', 'Hardware'],
    skip: 'Skip to content',
    nav: { label: 'Main', home: 'Aitor Funes, home', inicio: 'Home', sobre: 'About', trabajo: 'Projects', servicios: 'Services', contacto: 'Contact' },
    switchTo: 'ES',
    switchLabel: 'Leer en español',
    theme: { toLight: 'Switch to light theme', toDark: 'Switch to dark theme' },
    hero: { kicker: 'Aitor Funes · portfolio', title: ['Websites, apps and systems', 'made to measure.'], sub: "I'm Aitor. I design and build things that actually work: for local businesses and on my own.", cta: 'See projects', work: "Let's talk", drag: 'Drag the logo to turn it', tap: 'Tap the logo' },
    about: {
      heading: 'About',
      file: 'about.txt',
      folder: 'projects',
      placeholder: 'or type here (try help)',
      lead: "Hi, I'm Aitor Funes. I make custom websites, apps and systems, and this is where I collect what I've built: work for real businesses and my own projects still in progress.",
      p2: 'I work across web development, systems and hardware. I like giving things a second life: an old machine turned into a 24/7 server, a repetitive process solved with automation, or a loose idea turned into a real application.',
      rulesBefore: 'My three rules: ',
      rules: 'functional, clean and well made',
      rulesAfter: '. I analyse, compare options and keep going with the most solid one until it is stable.',
    },
    work: {
      title: 'Real projects',
      intro: 'Work in use at local businesses, plus my own projects. Open any of them to see the problem it solves and how.',
    },
    services: {
      title: 'How I can help',
      claim: 'No fixed packages: tell me what you need and I will tell you how I would do it and what it would cost.',
      proof: 'Example',
      items: {
        'A-01': 'Custom websites and applications',
        'A-02': 'Automating repetitive tasks',
        'A-03': 'Private systems on your own computer',
        'A-04': 'Screens, kiosks and reused equipment',
      } as Record<string, string>,
      desc: {
        'A-01': 'A website that brings in customers, or an app built around the way you work.',
        'A-02': 'Invoices, reminders, reports: what you do by hand today, done on its own.',
        'A-03': 'Tools that run in your office, with your data never leaving it.',
        'A-04': 'A new job for screens, tablets or computers you already have.',
      } as Record<string, string>,
    },
    contact: {
      title: "Shall we talk about your project?",
      intro: 'Tell me what you need. I will reply with some guidance and, if it fits, a no-obligation quote. Three steps, two minutes.',
      introDirect: 'Tell me what you need by email: what is happening now and what you would like to achieve. I will reply with some guidance and, if it fits, a no-obligation quote.',
      writeMe: 'Send me an email', copy: 'copy', copied: 'copied ✓', mailSubject: 'Project via aitorfunes.dev',
      received: 'Message sent',
      receivedNote: (t: string) => `You will get an email with your reference. I reply within ${t}.`,
      again: 'Send another',
      step1: '01 · What do you need?',
      needs: [['web', 'Website'], ['app', 'App'], ['automatizacion', 'Automation'], ['hardware', 'Hardware'], ['otro', 'Other']] as [string, string][],
      step2: '02 · Tell me the context',
      message: 'What is happening now and what you would like to achieve',
      deadline: 'Rough timeline',
      budget: 'Budget in mind (optional)',
      step3: '03 · How do I reach you?',
      name: 'Name',
      email: 'Email',
      company: 'Company (optional)',
      channel: 'Preferred channel',
      channels: [['email', 'Email'], ['llamada', 'Phone call'], ['whatsapp', 'WhatsApp']] as [string, string][],
      consent: ['I accept the ', 'privacy policy', ' and that this data is only used to reply to me.'],
      submit: 'Send message',
      alt: 'Prefer email?',
      community: { title: 'Memorioso community', text: 'My Discord server: projects, experiments and chat. Come by.', cta: 'Join on Discord' },
    },
    footer: {
      contact: 'Contact', reply: (t: string) => `I reply within ${t}`, clock: 'Time in Spain',
      links: 'Links', privacy: 'Privacy', made: 'Designed and built by Aitor Funes',
    },
    case: {
      back: '← All projects', spec: { client: 'Client', year: 'Year', status: 'Status', env: 'Runs on' },
      chapters: 'Chapters', next: 'Next project', related: 'Related services',
      briefLabel: 'In short', brief: ['The problem', 'What I did', 'The result'],
      cta: 'Working on something similar?', ctaBtn: 'Tell me about it', demo: 'View demo', repo: 'Repository',
      status: { 'en producción': 'in use', clasificado: 'classified', 'en desarrollo': 'in development', publicado: 'published', 'hardware reborn': 'hardware reborn' } as Record<string, string>,
    },
    visual: {
      note: 'illustration · not a screenshot',
      kioskLabel: 'Kiosk illustration: idle promotions, touch and browsing',
      kioskStates: ['idle', 'touch', 'browsing'],
      kioskCta: 'tap to start',
      aiLabel: 'System illustration: scanned document, personal data blacked out, local analysis with MedGemma and a report, with nothing stored',
      aiFile: 'record.pdf', aiModel: 'local model', aiReport: 'GDPR report',
      aiTags: [['RAM', 'volatile'], ['disk', '0 B written'], ['network', 'no external connection']] as [string, string][],
      ledgerLabel: 'Recreation of the finance app: a new invoice with an automatic number, a payment reminder and the invoice paid; all data is invented',
      ledgerBilled: 'Billed this month', ledgerPending: 'Pending payment', ledgerVat: 'Quarter VAT',
      ledgerDue: 'Pending', ledgerPaid: 'Paid', ledgerToast: '🔔 1 invoice due in 3 days',
      ledgerSteps: ['invoice with automatic number', 'payment reminder', 'paid and quarter up to date'],
      ledgerNote: 'recreation · invented data',
    },
    notFound: { title: '404 · Page not found · Aitor Funes', h1: '404 · Page not found', p: 'This page does not exist or has moved.', back: 'Back to home', alt: 'AF-01 emblem' },
  },
};

export type UI = (typeof ui)['es'];
