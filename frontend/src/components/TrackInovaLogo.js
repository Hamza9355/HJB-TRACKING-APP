import React from 'react';
import logo from '../assets/sfed-traking-logo.png';

const sizes = {
  small: 120,
  medium: 190,
  large: 280,
};

const TrackInovaLogo = ({ size = 'medium', className = '' }) => (
  <img
    src={logo}
    alt="SFED-TRAKING — STOPFIRE Electrobat Division"
    className={className}
    style={{ width: sizes[size] || sizes.medium, maxWidth: '100%', height: 'auto', objectFit: 'contain' }}
  />
);

export default TrackInovaLogo;
