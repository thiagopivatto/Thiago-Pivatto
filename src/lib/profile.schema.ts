import { z } from 'zod';

export const YearMonthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'YearMonth must be YYYY-MM');

export const HttpsUrlSchema = z
  .string()
  .url()
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password;
    } catch {
      return false;
    }
  }, 'URL must use https');

const LocalOrHttpsAssetSchema = z.string().min(1).refine(
  (value) => (/^\/(?!\/)[^\\]*$/.test(value) && !value.split('/').includes('..')) || HttpsUrlSchema.safeParse(value).success,
  'Asset must be a local path or an https URL',
);

export const LocalizedSchema = z.object({
  en: z.string().min(1),
  'pt-br': z.string().optional(),
  es: z.string().optional(),
});

export const SyncControlSchema = z.object({
  lockedFields: z.array(z.string().min(1)).optional(),
  hidden: z.boolean().optional(),
  archived: z.boolean().optional(),
  pendingReview: z.boolean().optional(),
  archiveReason: z.enum(['private', 'unavailable', 'missing', 'archived']).optional(),
});

const syncControl = SyncControlSchema.shape;

export const OrgSchema = z.object({
  ...syncControl,
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'org id must be kebab-case'),
  name: z.string().min(1),
  domain: z.string().optional(),
  logo: LocalOrHttpsAssetSchema.optional(),
  logoMono: z.boolean().default(true),
  linkedinUrl: HttpsUrlSchema.optional(),
});

export const MetricSchema = z.object({
  id: z.string().min(1),
  value: z.string().min(1),
  label: LocalizedSchema,
  sourceOrgId: z.string().min(1),
});

const PositionBaseSchema = z.object({
  ...syncControl,
  id: z.string().min(1),
  title: z.string().min(1),
  employerId: z.string().min(1),
  clientId: z.string().optional(),
  type: z.enum([
    'contract',
    'full-time',
    'internship',
    'part-time',
    'freelance',
    'self-employed',
    'other',
  ]),
  start: YearMonthSchema,
  end: YearMonthSchema.nullable(),
  location: z.string().min(1),
  remote: z.boolean(),
  domains: z.array(z.string()).max(4),
  bullets: z.array(LocalizedSchema),
  stack: z.array(z.string()),
  concurrent: z.boolean().default(false),
  metricIds: z.array(z.string()).default([]),
  source: z.enum(['linkedin-export', 'linkedin-public', 'manual']),
});

export const PositionSchema = PositionBaseSchema.superRefine((position, ctx) => {
  if (position.source === 'manual' && (position.bullets.length < 1 || position.bullets.length > 5)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['bullets'],
      message: 'Manual and exported positions must contain between one and five bullets.',
    });
  }
});

export const ProjectSchema = z.object({
  ...syncControl,
  id: z.string().min(1),
  name: z.string().min(1),
  tagline: LocalizedSchema,
  description: LocalizedSchema,
  stack: z.array(z.string()),
  liveUrl: HttpsUrlSchema.optional(),
  repoUrl: HttpsUrlSchema.optional(),
  repo: z.string().optional(),
  testing: z.array(z.string()),
  category: z.enum(['featured', 'academic']),
  start: YearMonthSchema.optional(),
  source: z.enum(['manual', 'github']).optional(),
  githubId: z.number().int().optional(),
});

export const SkillSchema = z.object({
  ...syncControl,
  name: z.string().min(1),
  group: z.enum([
    'practices',
    'api',
    'data',
    'automation',
    'languages',
    'cicd-cloud',
    'mobile-tools',
    'ai',
  ]),
  level: z.enum(['professional', 'personal']),
});

export const CertificationSchema = z.object({
  ...syncControl,
  name: z.string().min(1),
  issuer: z.string().min(1),
  year: z.number().int().optional(),
  category: z.enum(['language', 'course', 'other']),
});

export const EducationSchema = z.object({
  ...syncControl,
  school: z.string().min(1),
  degree: LocalizedSchema,
  start: YearMonthSchema,
  end: YearMonthSchema,
  location: z.string().min(1),
});

export const LanguageSchema = z.object({
  ...syncControl,
  name: LocalizedSchema,
  level: z.string().min(1),
});

export const HighlightSchema = z.object({
  id: z.string().min(1),
  value: z.string().min(1),
  label: LocalizedSchema,
});

export const CaseStudySchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  title: LocalizedSchema,
  summary: LocalizedSchema,
  relatedPositionId: z.string().min(1),
  readingMinutes: z.number().int().positive(),
  sections: z.object({
    context: LocalizedSchema,
    risk: LocalizedSchema,
    approach: LocalizedSchema,
    outcome: LocalizedSchema,
    tools: z.array(z.string()),
  }),
  source: z.literal('manual'),
});

export const AiAssistedSchema = z.object({
  how: LocalizedSchema,
  guardrails: LocalizedSchema,
  example: LocalizedSchema,
});

export const ProfileSchema = z.object({
  meta: z.object({
    syncedAt: z.string().datetime(),
    source: z.string().min(1),
    schemaVersion: z.literal(2),
  }),
  basics: z.object({
    name: z.string().min(1),
    headline: LocalizedSchema,
    roleLine: LocalizedSchema,
    descriptorLine: LocalizedSchema,
    hook: LocalizedSchema,
    summary: z.array(LocalizedSchema).max(3),
    location: z.string().min(1),
    timezone: z.string().min(1),
    yearsOfExperience: z.string().min(1),
    contractModel: LocalizedSchema,
    relocation: LocalizedSchema,
    contextLine: LocalizedSchema,
    eyebrow: LocalizedSchema,
    openToRoles: z.array(z.string()).min(1),
    photo: LocalOrHttpsAssetSchema,
    cvPdf: LocalOrHttpsAssetSchema,
  }),
  contact: z.object({
    email: z.string().email(),
    linkedin: HttpsUrlSchema,
    github: HttpsUrlSchema,
    calendly: HttpsUrlSchema.optional(),
  }),
  orgs: z.array(OrgSchema),
  metrics: z.array(MetricSchema),
  highlights: z.array(HighlightSchema),
  positions: z.array(PositionSchema),
  projects: z.array(ProjectSchema),
  skills: z.array(SkillSchema),
  certifications: z.array(CertificationSchema),
  education: z.array(EducationSchema),
  languages: z.array(LanguageSchema),
  testimonials: z.array(z.object({ ...syncControl, id: z.string().min(1), author: z.string().min(1), role: LocalizedSchema.optional(), text: LocalizedSchema, url: HttpsUrlSchema.optional(), source: z.enum(['manual','linkedin-public','linkedin-export']).optional() })).optional(),
  lockedFields: z.array(z.string().min(1)).optional(),
  caseStudies: z.array(CaseStudySchema),
  aiAssisted: AiAssistedSchema,
  logoRailOrgIds: z.array(z.string()),
  trademarkNote: LocalizedSchema,
});

export type Profile = z.infer<typeof ProfileSchema>;
export type Localized = z.infer<typeof LocalizedSchema>;
export type Position = z.infer<typeof PositionSchema>;
export type Project = z.infer<typeof ProjectSchema>;
export type Skill = z.infer<typeof SkillSchema>;
export type Org = z.infer<typeof OrgSchema>;
export type CaseStudy = z.infer<typeof CaseStudySchema>;
export type Highlight = z.infer<typeof HighlightSchema>;

export const ALLOWED_HIGHLIGHT_VALUES = [
  '9+',
  '~100M',
  '300+',
  '10+',
  '30+',
  '~2h → ~30 min',
  '200+',
  '4+',
  '5+',
  '6+',
  '3',
] as const;

export const PERSONAL_SKILL_NAMES = [
  'Playwright',
  'TypeScript',
  'JavaScript',
  'Node.js',
  'SQLite',
  'Vitest',
  'GitHub Actions',
  'Supabase',
  'React',
] as const;

export const STUDY_SKILL_NAMES = [
  'REST Assured',
  'Robot Framework',
  'K6',
  'JMeter',
  'GraphQL',
  'Espresso',
  'XCUITest',
  'Python',
  'GCP',
  'MongoDB',
  'PostgreSQL',
] as const;
