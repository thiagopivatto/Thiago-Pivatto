import React from 'react';
import { motion } from 'framer-motion';

interface ExperienceItem {
  role: string;
  clientName: string;
  via: string;
  period: string;
  employmentType?: string;
  domain?: string;
  tools: string[];
  bullets: string[];
  achievement?: string;
}

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, delay: i * 0.05 },
  }),
};

const experiences: ExperienceItem[] = [
  {
    role: 'Senior QA Engineer',
    clientName: 'Ascensus',
    via: 'Persistent',
    period: 'Apr 2026 – Current',
    employmentType: 'Contract',
    domain: 'Financial Services · Retirement & IRA Platforms · Enterprise Systems',
    tools: ['Azure DevOps', 'Oracle', 'SQL Server', 'Jira'],
    bullets: [
      'Defined test strategy and release gates for 3+ Agile teams, cutting escaped defects by ~20%',
      'Caught ~15 requirement gaps per sprint by reviewing specs before development began, reducing rework',
      'Reduced production risk on 4+ major yearly releases by aligning engineering, analysts, and stakeholders pre-sprint',
      'Queried Oracle and SQL Server to verify financial calculations across 10+ regulatory compliance rules',
    ],
  },
  {
    role: 'Senior QA Engineer / Quality Lead',
    clientName: 'Step Up for Students',
    via: 'Praxent',
    period: 'Mar 2025 – Mar 2026',
    employmentType: 'Contract',
    domain: 'FinTech · Scholarship & Financial Platforms',
    tools: ['Azure DevOps', 'Oracle', 'Postman'],
    bullets: [
      'Tested high-volume scholarship and payment workflows processing hundreds of millions in annual disbursements',
      'Defined acceptance criteria with product leadership, reducing mid-sprint requirement changes by ~25%',
      'Executed API, integration, and regression tests covering 200+ critical financial workflows end-to-end',
      'Cut QA cycle time by 30% by building reusable test scripts and standardizing validation workflows',
    ],
  },
  {
    role: 'Senior QA Engineer',
    clientName: 'The Weather Channel',
    via: 'Andela',
    period: 'Dec 2023 – Dec 2024',
    employmentType: 'Contract',
    domain: 'Mobile Applications · Real-Time Data Platforms · Global Scale',
    tools: ['Jira', 'TestRail', 'Charles Proxy', 'Postman'],
    bullets: [
      'Tested Android, iOS, and API releases for a real-time weather application used by ~100M users globally',
      'Caught 50+ critical defects before release, preventing major production failures across 3 platforms',
      'Standardized reusable test scenarios across platforms, cutting test review time by ~20%',
      'Intercepted and validated ~30 API and network calls per release cycle using Postman and Charles Proxy',
    ],
  },
  {
    role: 'QA Engineer',
    clientName: 'Pfizer',
    via: 'Appnovation',
    period: 'Aug 2023 – Apr 2024',
    employmentType: 'Contract',
    domain: 'Healthcare · Enterprise Platforms · Pharmaceutical Compliance',
    tools: ['Postman', 'TestRail', 'Jira'],
    bullets: [
      'Wrote and maintained 100+ test cases covering critical pharmaceutical compliance and regulatory workflows',
      'Tested UI and APIs across 5+ major release cycles for enterprise healthcare platforms serving 10+ global markets',
      'Verified application behavior against pharmaceutical compliance standards across 10+ regulated markets',
      'Coordinated QA sign-off with 8+ global stakeholders across time zones during high-risk release cycles',
    ],
  },
  {
    role: 'System Integration Tester',
    clientName: 'eShopWorld',
    via: 'Dreamdev',
    period: 'Jun 2022 – Jun 2023',
    employmentType: 'Contract',
    domain: 'Global eCommerce · Payment & Logistics Integrations',
    tools: ['Azure DevOps', 'Jira', 'Postman'],
    bullets: [
      'Tested payment gateways, tax engines, and logistics APIs across 15+ country integrations',
      'Validated 5+ third-party integrations for an eCommerce platform processing millions in daily transactions',
      'Diagnosed root causes of 20+ backend failures, reducing reoccurrence rate by ~30%',
      'Increased integration test coverage by ~40%, cutting release-blocking defects by ~25%',
    ],
  },
  {
    role: 'QA Engineer',
    clientName: 'Kimberly-Clark',
    via: 'Tech Mahindra',
    period: 'Nov 2021 – Jun 2022',
    employmentType: 'Full-time',
    domain: 'Enterprise Healthcare Applications',
    tools: ['Jira', 'Chrome DevTools'],
    bullets: [
      'Tested web, desktop, and mobile healthcare applications across 3 platforms and 5+ user roles',
      'Executed 200+ regression and UAT test cases per release cycle across enterprise application suites',
      'Caught 10+ critical defects per sprint before production, preventing costly rollbacks and business risk',
      'Delivered QA sign-off on 4+ major releases with zero critical defect escapes to production',
    ],
  },
  {
    role: 'QA Automation Engineer',
    clientName: 'K2 Partnering Solutions',
    via: 'K2 Partnering Solutions',
    period: 'Jul 2021 – Nov 2021',
    employmentType: 'Full-time',
    domain: 'Salesforce Ecosystem · HR Internal Platforms',
    tools: ['Katalon Studio', 'Groovy', 'Azure DevOps'],
    bullets: [
      'Built a Katalon/Groovy automation framework covering 80+ Salesforce CRM workflow test cases from scratch',
      'Automated 60+ Salesforce and HR platform scenarios, cutting manual testing effort by ~40%',
      'Integrated test suites into Azure DevOps CI/CD pipelines, enabling automated daily regression runs',
      'Reduced regression cycle from 2 days to 4 hours by automating critical Salesforce end-to-end workflows',
    ],
  },
  {
    role: 'Test Automation Engineer',
    clientName: 'Ágora Investimentos',
    via: 'Capgemini',
    period: 'Oct 2020 – Jul 2021',
    employmentType: 'Full-time',
    domain: 'Financial Services · Investment & Trading Platforms',
    tools: ['Selenium', 'Appium', 'C#', 'xUnit', 'Docker', 'TFS'],
    bullets: [
      'Built Selenium WebDriver and Appium frameworks covering 150+ test cases for financial web and mobile apps',
      'Automated cross-platform regression suites on Android and iOS, cutting regression execution time by ~35%',
      'Tested mobile trading applications used by 50K+ retail investors across Android and iOS platforms',
      'Containerized test environments with Docker, reducing environment setup time by ~60%',
    ],
  },
  {
    role: 'Test Analyst',
    clientName: 'BNP Paribas / PACCAR Bank',
    via: 'Sopra Banking Software',
    period: 'Aug 2017 – Oct 2020',
    employmentType: 'Full-time',
    domain: 'Banking & Financial Systems · Enterprise Regulatory Platforms',
    tools: ['Selenium', 'Java', 'Oracle', 'SoapUI'],
    bullets: [
      'Expanded Selenium/Java automation suite by 40%, covering core banking and compliance workflows across 2 clients',
      'Tested 100+ API endpoints and compliance rules for banking platforms handling regulated financial data',
      'Produced QA documentation supporting 3+ regulatory audits with zero compliance findings',
      'Cut regression execution time by 50% by automating 200+ previously manual test cases',
    ],
  },
];

const Experience: React.FC = () => {
  return (
    <section id="experience" className="section-padding bg-black border-t border-gray-800/50">
      <div className="section-container">
        <motion.h2
          className="section-title section-title-accent"
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-50px' }}
          transition={{ duration: 0.4 }}
        >
          Experience
        </motion.h2>

        <div className="space-y-6 text-left">
          {experiences.map((exp, index) => (
            <motion.article
              key={`${exp.clientName}-${exp.period}`}
              className="card-base card-hover card-padding"
              custom={index}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: '-20px' }}
              variants={itemVariants}
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-4 mb-4 pb-4 border-b border-gray-800/60">
                <div className="min-w-0">
                  <h3 className="text-lg sm:text-xl font-medium text-white leading-snug">
                    {exp.role} – {exp.clientName}
                  </h3>
                  {exp.clientName !== exp.via && (
                    <p className="text-sm text-gray-500 mt-1">
                      via {exp.via}
                      {exp.employmentType && ` · ${exp.employmentType}`}
                    </p>
                  )}
                  {exp.clientName === exp.via && exp.employmentType && (
                    <p className="text-sm text-gray-500 mt-1">{exp.employmentType}</p>
                  )}
                </div>
                <span className="text-sm sm:text-base text-neon-blue/80 tabular-nums font-medium shrink-0">
                  {exp.period}
                </span>
              </div>
              {exp.domain && (
                <p className="text-body-sm mb-3">{exp.domain}</p>
              )}
              <p className="text-body-sm mb-4">
                <span className="font-medium text-gray-400">Tools:</span> {exp.tools.join(', ')}
              </p>
              <ul className="space-y-2">
                {exp.bullets.map((bullet, i) => (
                  <li key={i} className="text-body flex gap-2">
                    <span className="text-neon-blue/60 mt-1 shrink-0">•</span>
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
              {exp.achievement && (
                <p className="text-body border-l-2 border-neon-blue/50 pl-4 mt-5">
                  <span className="font-medium text-neon-blue/80">Achievement:</span> {exp.achievement}
                </p>
              )}
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Experience;
