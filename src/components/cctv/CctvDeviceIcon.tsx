import React from 'react';
import type { CctvDeviceType } from '../../types/cctv';

interface CctvDeviceIconProps {
  type: CctvDeviceType;
  className?: string;
}

export const CctvDeviceIcon: React.FC<CctvDeviceIconProps> = ({
  type,
  className = 'w-6 h-6',
}) => {
  switch (type) {
    case 'analog-bullet':
    case 'ip-bullet':
    case 'outdoor-camera':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
          <path d="M3 10l12-4 3 6-12 4z" strokeLinejoin="round" />
          <path d="M18 10l3 1v3l-3-1" strokeLinejoin="round" />
          <path d="M7 14v5H4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="19" cy="11.5" r="0.8" fill="currentColor" />
        </svg>
      );

    case 'analog-dome':
    case 'ip-dome':
    case 'indoor-camera':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
          <path d="M4 9h16" strokeLinecap="round" />
          <path d="M5 9a7 7 0 0 0 14 0" />
          <circle cx="12" cy="12" r="2.2" />
          <circle cx="12" cy="12" r="0.7" fill="currentColor" />
          <path d="M3 7h18v2H3z" strokeLinejoin="round" />
        </svg>
      );

    case 'ptz-camera':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
          <path d="M8 3h8v3H8z" strokeLinejoin="round" />
          <path d="M12 6v2" strokeLinecap="round" />
          <circle cx="12" cy="13.5" r="5.5" />
          <circle cx="12" cy="13.5" r="2" fill="currentColor" />
          <path d="M4 13.5h2M18 13.5h2" strokeLinecap="round" />
        </svg>
      );

    case 'dvr':
    case 'nvr':
    case 'hybrid-dvr':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
          <rect x="2.5" y="7" width="19" height="10" rx="2" />
          <path d="M6 12h6" strokeLinecap="round" />
          <circle cx="16" cy="12" r="1" fill="currentColor" />
          <circle cx="19" cy="12" r="1" fill="currentColor" />
          <path d="M5 17v1.5M19 17v1.5" strokeLinecap="round" />
        </svg>
      );

    case 'poe-switch':
    case 'ethernet-switch':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
          <rect x="2.5" y="7.5" width="19" height="9" rx="1.5" />
          <path d="M6 11h1.5M9.5 11H11M13 11h1.5M16.5 11H18" strokeLinecap="round" />
          {type === 'poe-switch' ? (
            <path d="M12.5 13l-1.5 2h2l-1.5 2" strokeLinecap="round" strokeLinejoin="round" />
          ) : (
            <path d="M6 13.5h12" strokeLinecap="round" />
          )}
        </svg>
      );

    case 'cctv-router':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
          <rect x="3" y="13" width="18" height="7" rx="1.5" />
          <path d="M7 13V6M17 13V6" strokeLinecap="round" />
          <circle cx="7" cy="5" r="1" fill="currentColor" />
          <circle cx="17" cy="5" r="1" fill="currentColor" />
          <path d="M7 16.5h4M15 16.5h2" strokeLinecap="round" />
        </svg>
      );

    case 'cctv-monitor':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
          <rect x="2.5" y="4" width="19" height="13" rx="1.5" />
          <path d="M12 4v13M2.5 10.5h19" strokeWidth="1.2" opacity="0.65" />
          <path d="M8 20h8M12 17v3" strokeLinecap="round" />
        </svg>
      );

    case 'hdd-storage':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
          <rect x="4" y="3.5" width="16" height="17" rx="2" />
          <circle cx="12" cy="10.5" r="4" />
          <circle cx="12" cy="10.5" r="1.2" fill="currentColor" />
          <path d="M8 17.5h8" strokeLinecap="round" />
        </svg>
      );
  }
};
