export interface LogoEntry {
  name: string;
  logo?: string;
}

/** Most recent first (top-left); first slot reserved for upcoming logo */
export const COMPANIES: LogoEntry[] = [
  { name: 'Persistent', logo: '/images/companies/persistent.png'},
  { name: 'Praxent', logo: '/images/companies/praxent.png' },
  { name: 'Andela', logo: '/images/companies/andela.png' },
  { name: 'Appnovation', logo: '/images/companies/appnovation.png' },
  { name: 'Dreamdev', logo: '/images/companies/dreamdev.png' },
  { name: 'Tech Mahindra', logo: '/images/companies/techmahindra.png' },
  { name: 'K2 Partnering Solutions', logo: '/images/companies/k2.png' },
  { name: 'Capgemini', logo: '/images/companies/capgemini.png' },
  { name: 'Sopra Banking Software', logo: '/images/companies/sopra.png' },
];

export const CLIENTS: LogoEntry[] = [
  { name: 'Ascensus', logo: '/images/clients/ascensus.png'},
  { name: 'Step Up for Students', logo: '/images/clients/sufs.png' },
  { name: 'Weather Channel', logo: '/images/clients/weather-channel.png' },
  { name: 'Pfizer', logo: '/images/clients/pfizer.png' },
  { name: 'eShopWorld', logo: '/images/clients/eshopworld.png' },
  { name: 'Kimberly-Clark', logo: '/images/clients/kimberly-clark.png' },
  { name: 'Ágora Investimentos', logo: '/images/clients/agora.png' },
  { name: 'PACCAR Bank', logo: '/images/clients/paccar.png' },
  { name: 'BNP Paribas', logo: '/images/clients/bnp.png' },
];
