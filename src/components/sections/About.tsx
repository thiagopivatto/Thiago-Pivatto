import React from 'react';
import { motion } from 'framer-motion';
import Image from 'next/image';
import {
  ABOUT_CLOSING,
  ABOUT_EXPERTISE,
  ABOUT_INTRO,
  ABOUT_PARAGRAPHS,
} from '../../data/profile';
import { COMPANIES, CLIENTS } from '../../data/logos';
import LogoGrid from '../ui/LogoGrid';

const fadeInUpVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4 },
  },
};

const About: React.FC = () => {
  return (
    <section
      id="about"
      className="section-padding bg-black border-t border-gray-800/50"
    >
      <div className="section-container section-container-wide">
        <motion.h2
          className="section-title section-title-accent"
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-50px' }}
          transition={{ duration: 0.4 }}
        >
          About
        </motion.h2>

        <motion.div
          className="card-base card-hover card-padding mb-8 sm:mb-10"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-30px' }}
          variants={fadeInUpVariants}
        >
          <h3 className="subsection-title mb-5">About me</h3>
          <p className="text-body text-lg text-gray-300 mb-4">{ABOUT_INTRO}</p>
          {ABOUT_PARAGRAPHS.map((paragraph) => (
            <p key={paragraph.slice(0, 48)} className="text-body mb-4 last:mb-0">
              {paragraph}
            </p>
          ))}
          <div className="mt-6 pt-6 border-t border-gray-800/80">
            <p className="subsection-title mb-3">Key areas of expertise</p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
              {ABOUT_EXPERTISE.map((item) => (
                <li key={item} className="text-body flex items-start gap-2">
                  <span className="text-neon-blue/60 mt-1.5 shrink-0">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-body mt-6 pt-6 border-t border-gray-800/80">{ABOUT_CLOSING}</p>
        </motion.div>

        <div className="about-secondary-grid">
          <motion.div
            className="about-panel card-base card-hover card-padding flex flex-col"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: '-30px' }}
            variants={fadeInUpVariants}
          >
            <h3 className="subsection-title mb-5">Education</h3>
            <div className="flex flex-col gap-5 flex-1 justify-center">
              <div className="about-info-block">
                <p className="text-white font-medium">B.Sc. Computer Engineering</p>
                <p className="text-body-sm mt-1">FIAP – Centro Universitário · 2016 – 2020</p>
              </div>
              <div className="about-info-block">
                <p className="text-white font-medium">Computer Technician</p>
                <p className="text-body-sm mt-1">ETEC – Centro Paula Souza · 2014 – 2015</p>
              </div>
            </div>
          </motion.div>

          <motion.div
            className="about-panel card-base card-hover card-padding flex flex-col"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: '-30px' }}
            variants={fadeInUpVariants}
          >
            <h3 className="subsection-title mb-5">Languages</h3>
            <div className="flex flex-col gap-4 flex-1 justify-center">
              {[
                { flag: '/images/flags/brazil.png', label: 'Portuguese', level: 'Native' },
                { flag: '/images/flags/usa.png', label: 'English', level: 'C1' },
                { flag: '/images/flags/spain.png', label: 'Spanish', level: 'B1' },
              ].map(({ flag, label, level }) => (
                <div key={label} className="flex items-center gap-4">
                  <div className="w-12 h-12 relative shrink-0 rounded-full overflow-hidden ring-1 ring-gray-700/80">
                    <Image src={flag} alt="" fill className="object-cover" sizes="48px" />
                  </div>
                  <div>
                    <p className="text-white font-medium">{label}</p>
                    <p className="text-body-sm">{level}</p>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div
            className="about-panel card-base card-padding flex flex-col"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: '-30px' }}
            variants={fadeInUpVariants}
          >
            <LogoGrid title="Companies" entries={COMPANIES} />
          </motion.div>

          <motion.div
            className="about-panel card-base card-padding flex flex-col"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: '-30px' }}
            variants={fadeInUpVariants}
          >
            <LogoGrid title="Clients" entries={CLIENTS} />
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default About;
