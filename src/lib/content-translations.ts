import type { Locale } from './profile';

// Display translations for short profile labels whose stored values remain language-neutral.
const translations: Record<string, { 'pt-br': string; es: string }> = {
  "São Paulo, Brazil": {
    "pt-br": "São Paulo, Brasil",
    "es": "São Paulo, Brasil"
  },
  "São Paulo, SP, Brazil": {
    "pt-br": "São Paulo, SP, Brasil",
    "es": "São Paulo, SP, Brasil"
  },
  "Remote, US client": {
    "pt-br": "Remoto, cliente nos EUA",
    "es": "Remoto, cliente en EE. UU."
  },
  "Remote": {
    "pt-br": "Remoto",
    "es": "Remoto"
  },
  "Remote, client in Dublin, Ireland": {
    "pt-br": "Remoto, cliente em Dublin, Irlanda",
    "es": "Remoto, cliente en Dublín, Irlanda"
  },
  "Financial Services": {
    "pt-br": "Serviços financeiros",
    "es": "Servicios financieros"
  },
  "Retirement & IRA": {
    "pt-br": "Previdência e IRA",
    "es": "Jubilación e IRA"
  },
  "Enterprise Systems": {
    "pt-br": "Sistemas corporativos",
    "es": "Sistemas empresariales"
  },
  "FinTech": {
    "pt-br": "FinTech",
    "es": "FinTech"
  },
  "Scholarship & Payment Disbursement": {
    "pt-br": "Bolsas de estudo e pagamentos",
    "es": "Becas y pagos"
  },
  "Consumer Mobile (iOS & Android)": {
    "pt-br": "Aplicativos móveis (iOS e Android)",
    "es": "Aplicaciones móviles (iOS y Android)"
  },
  "Real-Time Data": {
    "pt-br": "Dados em tempo real",
    "es": "Datos en tiempo real"
  },
  "Healthcare & Pharma": {
    "pt-br": "Saúde e farmacêutica",
    "es": "Salud y farmacéutica"
  },
  "Regulated Platforms": {
    "pt-br": "Plataformas reguladas",
    "es": "Plataformas reguladas"
  },
  "Cross-Border eCommerce": {
    "pt-br": "Comércio eletrônico internacional",
    "es": "Comercio electrónico internacional"
  },
  "Payments, Tax, Logistics": {
    "pt-br": "Pagamentos, impostos e logística",
    "es": "Pagos, impuestos y logística"
  },
  "Consumer Packaged Goods": {
    "pt-br": "Bens de consumo",
    "es": "Bienes de consumo"
  },
  "multi-brand, multi-locale": {
    "pt-br": "multimarcas e multilíngue",
    "es": "multimarca y multilingüe"
  },
  "Salesforce CRM": {
    "pt-br": "Salesforce CRM",
    "es": "Salesforce CRM"
  },
  "Internal HR Platforms": {
    "pt-br": "Plataformas internas de RH",
    "es": "Plataformas internas de RR. HH."
  },
  "Retail Investment & Trading (web and mobile)": {
    "pt-br": "Investimentos e negociação (web e mobile)",
    "es": "Inversiones y negociación (web y móvil)"
  },
  "Enterprise Banking": {
    "pt-br": "Sistemas bancários corporativos",
    "es": "Banca empresarial"
  },
  "clients BNP Paribas, PACCAR Bank, Banrisul": {
    "pt-br": "clientes BNP Paribas, PACCAR Bank, Banrisul",
    "es": "clientes BNP Paribas, PACCAR Bank, Banrisul"
  },
  "Fluent": {
    "pt-br": "Fluente",
    "es": "Fluido"
  },
  "Native": {
    "pt-br": "Nativo",
    "es": "Nativo"
  },
  "Native or bilingual proficiency": {
    "pt-br": "Nativo ou bilíngue",
    "es": "Nativo o bilingüe"
  },
  "Full professional proficiency": {
    "pt-br": "Proficiência profissional completa",
    "es": "Competencia profesional completa"
  },
  "Professional working proficiency": {
    "pt-br": "Proficiência profissional",
    "es": "Competencia profesional"
  },
  "Limited working proficiency": {
    "pt-br": "Proficiência limitada",
    "es": "Competencia limitada"
  },
  "Elementary proficiency": {
    "pt-br": "Proficiência básica",
    "es": "Competencia básica"
  }
};

export function translateLabel(value: string, locale: Locale): string {
  if (locale === 'en') return value;
  return translations[value]?.[locale] ?? value;
}
