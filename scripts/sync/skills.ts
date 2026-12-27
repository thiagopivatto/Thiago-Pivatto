import type { Profile, Skill } from '../../src/lib/profile.schema';
import { normalize } from './common';

// Add aliases here to classify skills that were held for review.
export const SKILL_GROUPS: Record<Skill['group'], string[]> = {
  practices: [
    'Risk-based testing', 'Shift-left testing', 'Release gates', 'Regulatory & compliance testing',
    'Financial data validation', 'E2E', 'End-to-end testing', 'Regression', 'Regression testing',
    'Smoke & sanity', 'Exploratory', 'Exploratory testing', 'UAT', 'User acceptance testing',
    'Cross-browser & cross-device', 'Root cause analysis', 'Software testing', 'Test automation',
    'Automation testing', 'Manual testing', 'Quality assurance', 'QA', 'Agile', 'Agile methodologies',
    'Scrum', 'Kanban', 'Test planning', 'Test strategy', 'Test cases', 'Test data management',
    'BDD', 'TDD', 'Integration testing', 'Functional testing', 'Performance testing',
    'Software quality assurance', 'Leadership', 'Mentoring', 'Code review',
  ],
  api: [
    'REST APIs', 'REST API', 'REST', 'RESTful APIs', 'RESTful web services', 'API', 'API testing',
    'SOAP', 'Postman', 'SoapUI', 'Charles Proxy', 'Chrome DevTools', 'Insomnia', 'Swagger',
    'OpenAPI', 'Web services', 'Third-party integration testing', 'Fiddler',
  ],
  data: [
    'Oracle', 'Oracle Database', 'SQL Server', 'Microsoft SQL Server', 'SQL', 'MySQL', 'PL/SQL',
    'T-SQL', 'Database testing', 'Databases', 'Data validation', 'Redis', 'Firebase', 'BigQuery',
    'Power BI', 'Tableau', 'Microsoft Excel', 'Excel',
  ],
  automation: [
    'Selenium WebDriver', 'Selenium', 'Appium', 'Katalon Studio', 'Katalon', 'xUnit',
    'Page Object Model', 'Playwright', 'Vitest', 'Cypress', 'Jest', 'JUnit', 'TestNG', 'Cucumber',
    'NUnit', 'WebdriverIO', 'Puppeteer', 'SpecFlow', 'Mocha',
  ],
  languages: [
    'Java', 'Java (QA automation)', 'C#', 'C# (QA automation)', 'Groovy', 'Groovy (QA automation)',
    'TypeScript', 'JavaScript', 'Node.js', 'HTML', 'CSS', 'HTML5', 'CSS3', 'React', 'Next.js',
    'Angular', 'Vue.js', 'Bash', 'Shell scripting', 'Kotlin', 'Swift', '.NET', 'Ruby', 'Go',
  ],
  'cicd-cloud': [
    'Azure DevOps', 'Jenkins', 'TFS', 'Docker', 'Git', 'Bitbucket', 'AWS (EC2, S3, Lambda)',
    'AWS', 'Amazon Web Services', 'Microsoft Azure', 'Azure', 'GitHub Actions', 'GitHub', 'GitLab',
    'CI/CD', 'Continuous integration', 'Continuous delivery', 'Kubernetes', 'Terraform', 'Linux',
    'Supabase', 'Vercel', 'Maven', 'Gradle', 'DevOps',
  ],
  'mobile-tools': [
    'Android & iOS testing', 'Android', 'iOS', 'Mobile testing', 'Mobile application testing',
    'BrowserStack', 'Jira', 'TestRail', 'Zephyr', 'Salesforce CRM', 'Confluence', 'Sauce Labs',
    'Android Studio', 'Xcode', 'Figma', 'Visual Studio Code', 'IntelliJ IDEA',
  ],
  ai: [
    'Cursor', 'Claude', 'GitHub Copilot', 'ChatGPT', 'Artificial intelligence', 'Generative AI',
    'Machine learning', 'Prompt engineering', 'OpenAI', 'Large language models', 'Gemini',
  ],
};

export function classifySkill(name: string, profile?: Profile): Skill['group'] | undefined {
  const key = normalize(name);
  const existing = profile?.skills.find((skill) => normalize(skill.name) === key);
  if (existing) return existing.group;
  for (const [group, names] of Object.entries(SKILL_GROUPS)) {
    if (names.some((candidate) => normalize(candidate) === key)) return group as Skill['group'];
  }
  return undefined;
}
