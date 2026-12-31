/**
 * Tools from the CV, grouped by what they were used for. List a tool only when the CV or Jędrzej says
 * where it was used. The ids are file names in src/content/experience.
 */
export const skills = [
  {
    use: 'Browser and visual tests',
    tools: [
      { names: 'Playwright', jobs: ['infermedica', 'meducase'] },
      { names: 'TypeScript', jobs: ['infermedica', 'meducase', 'comarch-healthcare'] },
      { names: 'JavaScript', jobs: ['infermedica'] },
      { names: 'Cypress', jobs: ['comarch-healthcare'] },
    ],
  },
  {
    use: 'API tests',
    tools: [
      { names: 'Python, pytest', jobs: ['infermedica'] },
      { names: 'Syrupy snapshots', jobs: ['infermedica'] },
      { names: 'Docker Compose', jobs: ['infermedica'] },
    ],
  },
  {
    use: 'Release decisions',
    tools: [
      { names: 'Exploratory testing, risk assessment', jobs: ['infermedica'] },
      { names: 'Sentry production errors', jobs: ['infermedica'] },
    ],
  },
  {
    use: 'Regulated software',
    tools: [
      { names: 'EU MDR verification documents', jobs: ['infermedica'] },
      { names: 'Requirements traceability', jobs: ['infermedica'] },
    ],
  },
  {
    use: 'Pipelines and cloud',
    tools: [
      { names: 'GitLab CI/CD', jobs: ['infermedica'] },
      { names: 'GCP', jobs: ['infermedica'] },
      { names: 'GitHub Actions, Docker', jobs: ['meducase'] },
    ],
  },
  {
    use: 'Web development',
    tools: [{ names: 'Next.js, PostgreSQL', jobs: ['meducase'] }],
  },
] as const;
