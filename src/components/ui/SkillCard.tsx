import React from 'react';
import { motion } from 'framer-motion';
import type { SkillCategory } from '../../data/skills';

interface SkillCardProps {
  category: SkillCategory;
  index: number;
}

const SkillCard: React.FC<SkillCardProps> = ({ category, index }) => {
  const Icon = category.icon;
  const tools = category.items.split(', ').map((item) => item.trim());

  return (
    <motion.article
      className="skill-matrix-card"
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-20px' }}
      transition={{ duration: 0.35, delay: index * 0.04 }}
    >
      <div className="skill-matrix-icon-wrap">
        <Icon className="skill-matrix-icon" aria-hidden />
      </div>
      <h3 className="skill-matrix-title">{category.title}</h3>
      <div className="skill-matrix-tags">
        {tools.map((tool) => (
          <span key={tool} className="skill-matrix-tag">
            {tool}
          </span>
        ))}
      </div>
      {category.note && <p className="skill-matrix-note">{category.note}</p>}
    </motion.article>
  );
};

export default SkillCard;
