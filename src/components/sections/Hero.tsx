import React from 'react';
import { motion } from 'framer-motion';
import { FaLinkedin, FaEnvelope, FaGoogleDrive, FaGithub, FaChevronDown } from 'react-icons/fa';
import { CV_URL, HERO_DESCRIPTION, HERO_HEADLINE } from '../../data/profile';

const container = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.15 },
  },
};

const item = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

const socialLinks = [
  { href: 'https://linkedin.com/in/thiagopivatto', label: 'LinkedIn', icon: FaLinkedin },
  { href: 'mailto:thiago.pivatto@outlook.com', label: 'Email', icon: FaEnvelope },
  { href: 'https://github.com/thiagopivatto', label: 'GitHub', icon: FaGithub },
  { href: CV_URL, label: 'CV', icon: FaGoogleDrive, external: true },
];

const Hero: React.FC = () => {
  return (
    <section
      id="home"
      className="relative min-h-[100dvh] flex flex-col items-center justify-center bg-black overflow-hidden"
    >
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[min(90vw,36rem)] h-[min(90vw,36rem)] bg-neon-blue/[0.07] rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-neon-blue/20 to-transparent" />
      </div>

      <div className="section-container relative z-10 w-full flex flex-col items-center justify-center py-20 sm:py-24">
        <motion.div
          className="hero-content"
          variants={container}
          initial="hidden"
          animate="visible"
        >
          <motion.p
            className="hero-eyebrow"
            variants={item}
            transition={{ duration: 0.45 }}
          >
            Portfolio · Quality Engineering
          </motion.p>

          <motion.h1
            className="hero-title"
            variants={item}
            transition={{ duration: 0.45 }}
          >
            Thiago Pivatto
          </motion.h1>

          <motion.p
            className="hero-headline"
            variants={item}
            transition={{ duration: 0.45 }}
          >
            {HERO_HEADLINE}
          </motion.p>

          <motion.p
            className="hero-description"
            variants={item}
            transition={{ duration: 0.45 }}
          >
            {HERO_DESCRIPTION}
          </motion.p>

          <motion.div
            className="hero-social"
            variants={item}
            transition={{ duration: 0.45 }}
          >
            {socialLinks.map(({ href, label, icon: Icon, external }) => (
              <a
                key={label}
                href={href}
                target={external || href.startsWith('http') ? '_blank' : undefined}
                rel={external || href.startsWith('http') ? 'noopener noreferrer' : undefined}
                className="hero-social-link"
                aria-label={label}
              >
                <Icon className="w-5 h-5" />
              </a>
            ))}
          </motion.div>

          <motion.div
            className="hero-actions"
            variants={item}
            transition={{ duration: 0.45 }}
          >
            <a
              href="#experience"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('experience')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="btn-primary min-w-[9.5rem]"
            >
              Experience
            </a>
            <a href="#contact" className="btn-secondary min-w-[9.5rem]">
              Contact
            </a>
            <a
              href={CV_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary inline-flex items-center justify-center gap-2 min-w-[9.5rem]"
            >
              <FaGoogleDrive className="w-4 h-4 shrink-0" />
              CV
            </a>
          </motion.div>
        </motion.div>

        <motion.a
          href="#about"
          className="hero-scroll"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.2, duration: 0.5 }}
          aria-label="Scroll to about section"
        >
          <FaChevronDown className="w-4 h-4 animate-bounce" />
        </motion.a>
      </div>
    </section>
  );
};

export default Hero;
