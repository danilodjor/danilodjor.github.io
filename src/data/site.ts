/**
 * Edit this file first. Keep the introduction short (two or three sentences).
 * Empty contact links are automatically hidden.
 */
export const site = {
  name: 'Danilo Dordevic',
  role: 'PhD researcher · ETH Zürich',
  location: 'Zürich, Switzerland',
  introduction:
    'I’m a PhD researcher at ETH Zürich, working on computer vision, multimodal learning, and robotics. My research focuses on how visual agents navigate unfamiliar environments and use human feedback when they need it.',
  about: [
    'I previously studied electrical engineering and information technology at ETH Zürich, with a focus on signal processing and machine learning.',
    'I’m also interested in how new technical capabilities translate into products and practical applications.',
  ],
  interests: ['Computer vision', 'Robotics', 'Multimodal learning', 'Technology and business'],
  nowUpdated: 'November 2026',
  now: [
    {
      heading: 'Research',
      description: 'Working on navigation and human-robot interaction with vision-language models.',
    },
    {
      heading: 'Reading',
      description: 'Following work on embodied AI, intelligent agents, and their practical applications.',
    },
  ],
  // Set these when ready. For a CV, add public/cv.pdf and set cvUrl to '/cv.pdf'.
  email: '',
  cvUrl: '',
  social: [
    // { label: 'GitHub', url: 'https://github.com/YOUR_USERNAME' },
    // { label: 'Google Scholar', url: 'https://scholar.google.com/citations?user=...' },
    // { label: 'LinkedIn', url: 'https://www.linkedin.com/in/...' },
  ] as Array<{ label: string; url: string }>,
} as const;
