import type { IconType } from 'react-icons';
import {
  FaRobot,
  FaCode,
  FaPlug,
  FaTachometerAlt,
  FaCogs,
  FaCloud,
  FaDatabase,
  FaLayerGroup,
  FaClipboardCheck,
  FaMobileAlt,
  FaBrain,
  FaSitemap,
} from 'react-icons/fa';

export interface SkillCategory {
  id: string;
  title: string;
  items: string;
  note?: string;
  icon: IconType;
}

export const SKILLS: SkillCategory[] = [
  {
    id: 'automation',
    title: 'Automation',
    items: 'Selenium, Playwright, Cypress, REST Assured, Robot Framework, Katalon Studio',
    icon: FaRobot,
  },
  {
    id: 'languages',
    title: 'Languages',
    items: 'Java, Python, JavaScript, TypeScript, C#, Groovy, SQL, Bash/Shell',
    icon: FaCode,
  },
  {
    id: 'api',
    title: 'API & Services',
    items: 'REST APIs, GraphQL, Postman, Insomnia, SoapUI, Charles Proxy, Microservices Testing',
    icon: FaPlug,
  },
  {
    id: 'performance',
    title: 'Performance',
    items: 'JMeter, K6, Load Testing, Stress Testing',
    icon: FaTachometerAlt,
  },
  {
    id: 'cicd',
    title: 'CI/CD & DevOps',
    items: 'Jenkins, GitHub Actions, Azure DevOps, Docker, Git, Bitbucket',
    icon: FaCogs,
  },
  {
    id: 'cloud',
    title: 'Cloud',
    items: 'AWS, Azure DevOps, GCP',
    icon: FaCloud,
  },
  {
    id: 'databases',
    title: 'Databases',
    items: 'Oracle, SQL Server, MySQL, PostgreSQL, MongoDB',
    icon: FaDatabase,
  },
  {
    id: 'frameworks',
    title: 'Frameworks',
    items: 'JUnit, TestNG, Cucumber (BDD), xUnit',
    note: 'test design patterns, Page Object Model',
    icon: FaLayerGroup,
  },
  {
    id: 'testManagement',
    title: 'Test Management',
    items: 'TestRail, Zephyr, Jira, Confluence',
    note: 'test planning, reporting, defect triage, QA governance',
    icon: FaClipboardCheck,
  },
  {
    id: 'mobile',
    title: 'Mobile',
    items: 'Android (Appium, Espresso), iOS (Appium, XCUITest)',
    note: 'native and cross-platform test automation',
    icon: FaMobileAlt,
  },
  {
    id: 'ai',
    title: 'AI & Tooling',
    items: 'GitHub Copilot, Cursor, Claude, ChatGPT',
    note: 'AI-assisted test generation, code review, productivity',
    icon: FaBrain,
  },
  {
    id: 'methodologies',
    title: 'Methodologies',
    items: 'Agile, Scrum, Kanban, SAFe, SDLC, STLC, BDD, TDD, Shift-Left, Risk-Based Testing',
    icon: FaSitemap,
  },
];
