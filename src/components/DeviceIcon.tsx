import React from 'react';
import type { DeviceType } from '../types/network';

interface DeviceIconProps {
  type: DeviceType;
  className?: string;
}

export const DeviceIcon: React.FC<DeviceIconProps> = ({ type, className = 'w-6 h-6' }) => {
  switch (type) {
    case 'pc':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="5" width="24" height="16" rx="2" stroke="currentColor" strokeWidth="1.75" />
          <path d="M8 9H24V17H8V9Z" stroke="currentColor" strokeWidth="1.2" opacity="0.55" />
          <path d="M13 21V25M19 21V25M10 25H22" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'laptop':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="7" width="20" height="14" rx="1.75" stroke="currentColor" strokeWidth="1.75" />
          <path d="M3 22.5H29L27 25.5H5L3 22.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case 'tablet':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="7" y="4" width="18" height="24" rx="2.5" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="16" cy="24.5" r="1" fill="currentColor" />
          <path d="M10.5 8H21.5" stroke="currentColor" strokeWidth="1.2" opacity="0.5" />
        </svg>
      );
    case 'smartphone':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="9.5" y="4" width="13" height="24" rx="2.5" stroke="currentColor" strokeWidth="1.75" />
          <path d="M14 7H18" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="16" cy="24.5" r="1" fill="currentColor" />
        </svg>
      );
    case 'ip-phone':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="10" width="22" height="16" rx="2" stroke="currentColor" strokeWidth="1.75" />
          <path d="M7 10V7C7 5.9 7.9 5 9 5H23C24.1 5 25 5.9 25 7V10" stroke="currentColor" strokeWidth="1.75" />
          <rect x="13" y="13" width="10" height="5" rx="1" stroke="currentColor" strokeWidth="1.2" />
          <path d="M14 21.5H22" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'server':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="4" width="22" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
          <rect x="5" y="12.5" width="22" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
          <rect x="5" y="21" width="22" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="9" cy="7.5" r="1" fill="currentColor" />
          <circle cx="9" cy="16" r="1" fill="currentColor" />
          <circle cx="9" cy="24.5" r="1" fill="currentColor" />
          <path d="M14 7.5H23M14 16H23M14 24.5H23" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'printer':
    case 'network-printer':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M9 11V5H23V11" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
          <rect x="4" y="11" width="24" height="11" rx="2" stroke="currentColor" strokeWidth="1.75" />
          <path d="M9 18H23V27H9V18Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M12 21.5H20M12 24H17" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="23.5" cy="14.5" r="1" fill="currentColor" />
          {type === 'network-printer' && (
            <path d="M25 6.5C26.5 7.5 27.5 9 27.5 10.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          )}
        </svg>
      );
    case 'router':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="11.5" stroke="currentColor" strokeWidth="1.75" />
          <path d="M11 11L15 15M15 15H11.5M15 15V11.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M21 21L17 17M17 17H20.5M17 17V20.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M21 11L17 15M17 15H20.5M17 15V11.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M11 21L15 17M15 17H11.5M15 17V20.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'switch-l2':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="3" y="9" width="26" height="14" rx="2" stroke="currentColor" strokeWidth="1.75" />
          <path d="M8 13.5H19M19 13.5L16.5 11M19 13.5L16.5 16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M24 18.5H13M13 18.5L15.5 16M13 18.5L15.5 21" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'switch-l3':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="3" y="6" width="26" height="20" rx="2" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="16" cy="16" r="5" stroke="currentColor" strokeWidth="1.4" />
          <path d="M6 11H10M22 11H26M6 21H10M22 21H26" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'hub':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="10" width="24" height="12" rx="2" stroke="currentColor" strokeWidth="1.75" />
          <path d="M8 16H24M24 16L21 13.5M24 16L21 18.5M8 16L11 13.5M8 16L11 18.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'bridge':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M4 21H28M6 21V14C6 11 10 9 16 9C22 9 26 11 26 14V21" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <path d="M12 21V13M20 21V13" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case 'repeater':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="11" width="20" height="10" rx="2" stroke="currentColor" strokeWidth="1.75" />
          <path d="M11 16H21M21 16L18 13.5M21 16L18 18.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'wireless-router':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="17" width="24" height="9" rx="2" stroke="currentColor" strokeWidth="1.75" />
          <path d="M9 17V10M23 17V10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <path d="M12.5 11.5C14.4 9.6 17.6 9.6 19.5 11.5M10 8.5C13.3 5.5 18.7 5.5 22 8.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="9" cy="21.5" r="1" fill="currentColor" />
          <circle cx="13" cy="21.5" r="1" fill="currentColor" />
        </svg>
      );
    case 'access-point':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="20" r="3" stroke="currentColor" strokeWidth="1.75" />
          <path d="M10.5 15.5C13.5 12.5 18.5 12.5 21.5 15.5M7 12C12 7 20 7 25 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M16 23V27M11 27H21" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'firewall':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="6" width="24" height="20" rx="2" stroke="currentColor" strokeWidth="1.75" />
          <path d="M4 13H28M4 19.5H28M12 6V13M20 6V13M16 13V19.5M11 19.5V26M21 19.5V26" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case 'modem':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="13" width="24" height="11" rx="2" stroke="currentColor" strokeWidth="1.75" />
          <path d="M8 18.5H15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="20" cy="18.5" r="1" fill="currentColor" />
          <circle cx="24" cy="18.5" r="1" fill="currentColor" />
          <path d="M10 13V8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'cloud':
    case 'internet-cloud':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M9.5 23.5H22.5C25.5 23.5 27.5 21.4 27.5 18.8C27.5 16.4 25.7 14.4 23.3 14.1C22.6 10.4 19.4 7.8 15.6 7.8C11.4 7.8 8 11.1 7.9 15.2C5.9 15.8 4.5 17.5 4.5 19.6C4.5 21.8 6.7 23.5 9.5 23.5Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          {type === 'internet-cloud' && (
            <circle cx="16" cy="16.5" r="3.5" stroke="currentColor" strokeWidth="1.2" />
          )}
        </svg>
      );
    case 'generic-network':
    case 'custom-device':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="6" width="20" height="20" rx="4" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="12" cy="12" r="1.5" fill="currentColor" />
          <circle cx="20" cy="12" r="1.5" fill="currentColor" />
          <circle cx="16" cy="20" r="1.5" fill="currentColor" />
          <path d="M12 12L20 12L16 20Z" stroke="currentColor" strokeWidth="1.3" />
        </svg>
      );
  }
};
