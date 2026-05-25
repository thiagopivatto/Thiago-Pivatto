import React from 'react';
import Image from 'next/image';
import { motion } from 'framer-motion';
import type { LogoEntry } from '../../data/logos';

interface LogoGridProps {
  title: string;
  entries: LogoEntry[];
}

const LogoGrid: React.FC<LogoGridProps> = ({ title, entries }) => {
  return (
    <div>
      <h3 className="subsection-title shrink-0">{title}</h3>
      <div className="logo-grid flex-1">
        {entries.map((entry, index) => (
          <motion.div
            key={entry.name}
            className={`logo-grid-cell ${!entry.logo ? 'logo-grid-cell--empty' : ''}`}
            initial={{ opacity: 0, scale: 0.96 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, margin: '-20px' }}
            transition={{ duration: 0.35, delay: index * 0.04 }}
          >
            {entry.logo ? (
              <div className="logo-grid-avatar">
                <Image
                  src={entry.logo}
                  alt={entry.name}
                  width={72}
                  height={72}
                  className="logo-grid-image"
                />
              </div>
            ) : (
              <span className="logo-grid-placeholder logo-grid-avatar" aria-label={`${entry.name} — logo coming soon`}>
                <span className="logo-grid-placeholder-icon" aria-hidden>
                  +
                </span>
                <span className="logo-grid-placeholder-name">{entry.name}</span>
              </span>
            )}
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default LogoGrid;
