export const site = {
  name: 'Jędrzej Suchowiecki',
  /** Role and level: under the name, in page titles and on the image for shared links. */
  role: 'Senior QA Automation Engineer',
  /** Main technologies for the first screen. Each one must also be in skills.ts. */
  tools: ['Playwright', 'TypeScript', 'Python', 'pytest', 'GitLab CI/CD'],
  description:
    'Senior QA automation engineer working on healthcare software, from product code and test automation to CI pipelines and releases.',
  /** Public copy of this site’s source. The tests are in its tests folder. */
  repository: 'https://github.com/jsuchowiecki/suchowiecki.pl-site',
  /** Address of the public demo repository. */
  demoRepository: 'https://github.com/jsuchowiecki/green-but-wrong',
  city: 'Wrocław, Poland',
  workMode: 'Remote in the EU',
  /** The link appears once this file is in public/. */
  cv: '/jedrzej-suchowiecki-cv.pdf',
  /** Leave it empty while the mailbox does not receive mail. The contact section then shows LinkedIn only. */
  email: 'jedrzej@suchowiecki.pl' as string,
  linkedin: 'https://www.linkedin.com/in/jedrzejsuchowiecki',
  github: 'https://github.com/jsuchowiecki',
  /** Where public/count.js reports a page view. The policy in public/.htaccess names the same address. */
  counter: 'https://jsuchowiecki.goatcounter.com/count',
} as const;

export const navigation = [
  { href: '/experience/', label: 'Experience' },
  /** In the menu only while a case study is public, see Base.astro. */
  { href: '/engineering/', label: 'Engineering' },
  { href: '/about/', label: 'About' },
  { href: '#contact', label: 'Contact' },
] as const;

/** Search engines are blocked unless the build is an explicit public release. */
export const isPublicRelease = process.env['PUBLIC_RELEASE'] === 'true';
