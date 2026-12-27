import skillsData from './skills.json';

export const PROFILE = {
  name: 'Apoorvaa GJ',
  firstName: 'APOORVAA',
  fullUpper: 'APOORVAA GJ.',
  year: new Date().getFullYear(),
  topLabel: 'DEVELOPER / CREATIVE TECHNOLOGIST / PROJECT BUILDER',
  titleLine: 'Developer | Creative Technologist | Project Builder',
  heroHeading: "HELLO, I'M APOORVAA.",
  tagline:
    "I'm a developer passionate about creating meaningful digital experiences, developing web applications and building innovative software solutions.",
  roles: [
    'Developer',
    'Creative Technologist',
    'Project Builder'
  ],
  location: 'Coimbatore, Tamil Nadu, India',
  heroCompactSkills: [
    'React.js',
    'Node.js',
    'Express.js',
    'MySQL',
    'JavaScript',
    'UI/UX Design'
  ],
  linkedinLabel: 'Apoorvaa GJ',
  githubHandle: 'APOORVAA-JAGANATHAN',
  githubUrl: 'https://github.com/APOORVAA-JAGANATHAN'
};

export const MARQUEE_WORDS = [
  'DEVELOPER',
  'CREATIVE TECHNOLOGIST',
  'PROJECT BUILDER',
  'INNOVATOR',
  'CREATIVE THINKER',
  'TECHNOLOGY ENTHUSIAST'
];

export const ABOUT_PARAGRAPHS = [
  "I am Apoorvaa GJ, a developer passionate about building creative digital experiences, web applications and practical software solutions.",
  'I am currently pursuing my final year MCA at KGiSL Institute of Information Management.',
  'I enjoy exploring new technologies, developing real-world applications and turning ideas into functional digital products.'
];

export const SKILL_GROUPS = skillsData;

// Personal projects are loaded dynamically from the backend database via GET /api/projects.
export const EXPERIENCE_EDUCATION = [
  {
    type: 'EXPERIENCE',
    tag: 'WORK',
    accent: 'red',
    role: 'Quality Control Associate',
    org: 'KGiSL Micro College',
    period: 'Experience',
    summary:
      'Maintaining quality standards, structured reviews, and dependable delivery across educational and operational workflows with sharp attention to detail.'
  },
  {
    type: 'EDUCATION',
    tag: 'POSTGRADUATE',
    accent: 'dark',
    role: 'MCA (Master of Computer Applications)',
    org: 'KGiSL Institute of Information Management',
    period: 'Pursuing Final Year',
    summary:
      'Advancing software engineering, full-stack web development, database systems, and applied technology innovation through hands-on project builds.'
  },
  {
    type: 'EDUCATION',
    tag: 'UNDERGRADUATE',
    accent: 'dark',
    role: 'BCA (Bachelor of Computer Applications)',
    org: 'KG College of Arts & Science, Coimbatore',
    period: 'Completed',
    summary:
      'Built strong core foundations in programming, web technologies, database management, and collaborative software project execution.'
  }
];
