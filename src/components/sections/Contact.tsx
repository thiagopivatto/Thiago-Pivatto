import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { FaEnvelope, FaLinkedin, FaMapMarkerAlt, FaPhone } from 'react-icons/fa';

const Contact: React.FC = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitStatus('idle');

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!response.ok) throw new Error('Failed to send message');

      setSubmitStatus('success');
      setFormData({ name: '', email: '', subject: '', message: '' });
    } catch (error) {
      setSubmitStatus('error');
      console.error('Error sending message:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const contactDetails = [
    {
      icon: FaEnvelope,
      label: 'Email',
      value: 'thiago.pivatto@outlook.com',
      href: 'mailto:thiago.pivatto@outlook.com',
    },
    {
      icon: FaPhone,
      label: 'Phone',
      value: '+55 11 99917-8699',
      href: 'tel:+5511999178699',
    },
    {
      icon: FaMapMarkerAlt,
      label: 'Location',
      value: 'São Paulo, Brazil',
    },
    {
      icon: FaLinkedin,
      label: 'LinkedIn',
      value: 'linkedin.com/in/thiagopivatto',
      href: 'https://linkedin.com/in/thiagopivatto',
    },
  ];

  return (
    <section id="contact" className="section-padding bg-black border-t border-gray-800/50">
      <div className="section-container section-container-wide">
        <motion.h2
          className="section-title section-title-accent"
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-50px' }}
          transition={{ duration: 0.4 }}
        >
          Contact
        </motion.h2>

        <motion.div
          className="contact-layout"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-30px' }}
          transition={{ duration: 0.4 }}
        >
          <aside className="contact-info card-base card-padding">
            <h3 className="subsection-title mb-4">Get in touch</h3>
            <p className="text-body mb-6">
              Open to opportunities, collaborations, and conversations about quality engineering and
              test automation.
            </p>
            <ul className="space-y-4">
              {contactDetails.map(({ icon: Icon, label, value, href }) => (
                <li key={label}>
                  {href ? (
                    <a href={href} className="contact-info-link group" target={href.startsWith('http') ? '_blank' : undefined} rel={href.startsWith('http') ? 'noopener noreferrer' : undefined}>
                      <span className="contact-info-icon-wrap">
                        <Icon className="w-4 h-4 text-neon-blue/80" aria-hidden />
                      </span>
                      <span>
                        <span className="block text-xs text-gray-500 uppercase tracking-wider mb-0.5">{label}</span>
                        <span className="text-sm text-gray-300 group-hover:text-neon-blue transition-colors">{value}</span>
                      </span>
                    </a>
                  ) : (
                    <div className="contact-info-link">
                      <span className="contact-info-icon-wrap">
                        <Icon className="w-4 h-4 text-neon-blue/80" aria-hidden />
                      </span>
                      <span>
                        <span className="block text-xs text-gray-500 uppercase tracking-wider mb-0.5">{label}</span>
                        <span className="text-sm text-gray-300">{value}</span>
                      </span>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </aside>

          <form onSubmit={handleSubmit} className="contact-form card-base card-hover card-padding">
            <h3 className="subsection-title mb-5">Send a message</h3>
            <div className="contact-form-grid">
              <div className="form-field">
                <label htmlFor="name" className="form-label">Name</label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  className="form-input"
                  required
                  autoComplete="name"
                />
              </div>
              <div className="form-field">
                <label htmlFor="email" className="form-label">Email</label>
                <input
                  type="email"
                  id="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  className="form-input"
                  required
                  autoComplete="email"
                />
              </div>
              <div className="form-field form-field--full">
                <label htmlFor="subject" className="form-label">Subject</label>
                <input
                  type="text"
                  id="subject"
                  name="subject"
                  value={formData.subject}
                  onChange={handleChange}
                  className="form-input"
                  required
                />
              </div>
              <div className="form-field form-field--full">
                <label htmlFor="message" className="form-label">Message</label>
                <textarea
                  id="message"
                  name="message"
                  value={formData.message}
                  onChange={handleChange}
                  rows={5}
                  className="form-input form-input--textarea"
                  required
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className={`w-full mt-6 btn-base ${
                isSubmitting ? 'bg-gray-700 border-gray-700 cursor-not-allowed text-gray-400' : 'btn-primary'
              }`}
            >
              {isSubmitting ? 'Sending...' : 'Send message'}
            </button>
            {submitStatus === 'success' && (
              <p className="form-feedback form-feedback--success">Message sent successfully.</p>
            )}
            {submitStatus === 'error' && (
              <p className="form-feedback form-feedback--error">Failed to send. Please try again.</p>
            )}
          </form>
        </motion.div>
      </div>
    </section>
  );
};

export default Contact;
