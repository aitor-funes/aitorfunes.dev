/**
 * Service areas and the case studies that prove each one.
 * `cases` are project slugs from src/content/proyectos (without .mdx).
 */
export const services = [
  { code: 'A-01', label: 'Webs y aplicaciones a medida', cases: ['gestor-limpiezas-nova', 'kiosco-farmacia-espejo', 'bunko3ds'] },
  { code: 'A-02', label: 'Automatización de procesos y tareas', cases: ['gestor-limpiezas-nova', 'ia-local-farmacia'] },
  { code: 'A-03', label: 'Sistemas, servidores y autoalojamiento', cases: ['ia-local-farmacia'] },
  { code: 'A-04', label: 'Kioscos, pantallas y reutilización de hardware', cases: ['bunko3ds', 'kiosco-farmacia-espejo'] },
] as const;

export const servicesFor = (slug: string) => services.filter((s) => (s.cases as readonly string[]).includes(slug));
