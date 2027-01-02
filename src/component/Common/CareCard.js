import React from 'react';
import { ChevronRight } from 'lucide-react';
import { Avatar } from './dashboard/HomeKit';
import ClinicianStatus from './ClinicianStatus';
import './ClinicianDetail.css';

/** The clear glass card with the person looking after you, and what you do with them most. */
export default function CareCard({ label, name, role, photo, status, onOpen, actions, accent }) {
  return (
    <section className="cc-glass" style={accent ? { '--cc': accent } : undefined} aria-label={label}>
      <button type="button" className="cc-who" onClick={onOpen} aria-label={`${label}: ${name}. See full details`}>
        <Avatar name={name.replace(/^dr\.?\s+/i, '')} src={photo} />
        <span className="cc-text">
          <em>{label}</em><strong>{name}</strong><span>{role}</span>
          <ClinicianStatus status={status} />
        </span>
        <span className="cc-go">Full details <ChevronRight size={16} /></span>
      </button>
      <div className="cc-acts">
        {actions.map(({ Icon, label: text, onClick }) => <button key={text} type="button" onClick={onClick}><Icon size={19} />{text}</button>)}
      </div>
    </section>
  );
}
