/** Site-wide settings. Fill in the TODOs before going live. */
export const site = {
  name: 'Aitor Funes',
  handle: 'aitor.funes',
  url: 'https://aitorfunes.dev',
  email: 'funesaitor@gmail.com',
  // TODO(Aitor): response time you commit to (proposal from the plan)
  responseTime: { es: '48 h laborables', en: '48 working hours' },
  /**
   * Legal data for /privacidad (privacy policy + legal notice).
   * Aitor is not registered as autónomo: no tax ID or address is published. If that changes,
   * the LSSI requires adding them to the legal notice.
   */
  legal: {
    holder: 'Aitor Funes del Pino',
    /** where the form's messages are delivered */
    delivery: { resend: true, webhook: false },
    /** messages without a professional relationship are deleted after this */
    retentionMonths: 12,
    updated: '2026-12-17',
  },
  links: {
    discord: 'https://discord.gg/4z9qGCSQeC',
    github: 'https://github.com/aitor-funes',
    instagram: 'https://instagram.com/aitor.funes',
  },
};
