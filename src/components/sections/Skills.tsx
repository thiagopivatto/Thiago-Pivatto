import React from 'react';
import { motion } from 'framer-motion';
import { SKILLS } from '../../data/skills';
import SkillCard from '../ui/SkillCard';

const Skills: React.FC = () => {
  return (
    <section id="skills" className="section-padding bg-black border-t border-gray-800/50">
      <div className="section-container section-container-wide">
        <motion.h2
          className="section-title section-title-accent"
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-50px' }}
          transition={{ duration: 0.4 }}
        >
          Skills
        </motion.h2>

        <div className="skill-matrix">
          {SKILLS.map((category, index) => (
            <SkillCard key={category.id} category={category} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
};

export default Skills;
