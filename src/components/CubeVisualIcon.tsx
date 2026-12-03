import React from 'react';

interface CubeVisualIconProps {
  visual: string;
  size?: number;
  className?: string;
}

export const CubeVisualIcon: React.FC<CubeVisualIconProps> = ({
  visual,
  size = 36,
  className = '',
}) => {
  const s = size;
  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {renderVisual(visual)}
    </svg>
  );
};

function renderVisual(visual: string) {
  switch (visual) {
    case 'cat':
      return (
        <>
          <polygon points="10,16 14,5 20,14" fill="#EA580C" stroke="#9A3412" strokeWidth="2" />
          <polygon points="38,16 34,5 28,14" fill="#EA580C" stroke="#9A3412" strokeWidth="2" />
          <rect x="8" y="12" width="32" height="28" rx="7" fill="#FB923C" stroke="#9A3412" strokeWidth="2" />
          <circle cx="18" cy="24" r="2.6" fill="#1E293B" />
          <circle cx="30" cy="24" r="2.6" fill="#1E293B" />
          <polygon points="24,27 21.5,30 26.5,30" fill="#BE185D" />
          <path d="M12 26H6M12 30H7M36 26H42M36 30H41" stroke="#9A3412" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
    case 'knight':
      return (
        <>
          <rect x="19" y="4" width="10" height="7" rx="3" fill="#EF4444" />
          <rect x="9" y="10" width="30" height="30" rx="6" fill="#94A3B8" stroke="#334155" strokeWidth="2" />
          <rect x="13" y="17" width="22" height="10" rx="3" fill="#1E293B" />
          <rect x="17" y="20" width="4" height="4" rx="1" fill="#FDE047" />
          <rect x="27" y="20" width="4" height="4" rx="1" fill="#FDE047" />
          <path d="M16 33H32" stroke="#475569" strokeWidth="2.5" strokeLinecap="round" />
        </>
      );
    case 'robot':
      return (
        <>
          <line x1="24" y1="4" x2="24" y2="11" stroke="#1D4ED8" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="24" cy="4" r="3" fill="#FACC15" />
          <rect x="8" y="11" width="32" height="29" rx="7" fill="#3B82F6" stroke="#1E3A8A" strokeWidth="2" />
          <rect x="13" y="17" width="22" height="12" rx="3" fill="#0F172A" />
          <circle cx="19" cy="23" r="2.5" fill="#38BDF8" />
          <circle cx="29" cy="23" r="2.5" fill="#38BDF8" />
          <rect x="17" y="33" width="14" height="3" rx="1.5" fill="#93C5FD" />
        </>
      );
    case 'rocket':
      return (
        <>
          <polygon points="8,35 14,25 14,38" fill="#DC2626" />
          <polygon points="40,35 34,25 34,38" fill="#DC2626" />
          <rect x="13" y="8" width="22" height="29" rx="9" fill="#F8FAFC" stroke="#334155" strokeWidth="2" />
          <path d="M15 14C17 7 31 7 33 14Z" fill="#EF4444" />
          <circle cx="24" cy="22" r="5" fill="#38BDF8" stroke="#1E293B" strokeWidth="2" />
          <polygon points="19,38 24,46 29,38" fill="#F97316" />
        </>
      );
    case 'slime':
      return (
        <>
          <rect x="7" y="13" width="34" height="27" rx="10" fill="#4ADE80" stroke="#15803D" strokeWidth="2" />
          <circle cx="18" cy="24" r="2.8" fill="#052E16" />
          <circle cx="30" cy="24" r="2.8" fill="#052E16" />
          <path d="M18 32Q24 29 30 32" stroke="#052E16" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="14" cy="18" r="2" fill="#BBF7D0" />
        </>
      );
    case 'dragon':
      return (
        <>
          <polygon points="11,14 14,5 20,12" fill="#FBBF24" />
          <polygon points="37,14 34,5 28,12" fill="#FBBF24" />
          <rect x="8" y="12" width="32" height="28" rx="8" fill="#EF4444" stroke="#7F1D1D" strokeWidth="2" />
          <circle cx="18" cy="24" r="2.8" fill="#FEF08A" />
          <circle cx="30" cy="24" r="2.8" fill="#FEF08A" />
          <path d="M17 33H31" stroke="#450A0A" strokeWidth="2.5" strokeLinecap="round" />
        </>
      );
    case 'platform':
      return (
        <>
          <rect x="6" y="10" width="36" height="28" rx="5" fill="#92400E" stroke="#451A03" strokeWidth="2" />
          <rect x="6" y="10" width="36" height="10" rx="4" fill="#22C55E" stroke="#14532D" strokeWidth="1.5" />
        </>
      );
    case 'moving_platform':
      return (
        <>
          <rect x="6" y="16" width="36" height="16" rx="5" fill="#0EA5E9" stroke="#0369A1" strokeWidth="2" />
          <path d="M12 24H36M15 21L12 24L15 27M33 21L36 24L33 27" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case 'coin':
      return (
        <>
          <rect x="9" y="9" width="30" height="30" rx="15" fill="#FACC15" stroke="#B45309" strokeWidth="2.5" />
          <rect x="19" y="16" width="10" height="16" rx="3" fill="#FEF08A" stroke="#B45309" strokeWidth="1.5" />
        </>
      );
    case 'star':
      return (
        <polygon
          points="24,6 29,17 41,18 32,26 35,38 24,32 13,38 16,26 7,18 19,17"
          fill="#FACC15"
          stroke="#CA8A04"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      );
    case 'spikes':
      return (
        <>
          <rect x="6" y="32" width="36" height="8" rx="3" fill="#475569" />
          <polygon points="8,32 14,13 20,32" fill="#EF4444" stroke="#991B1B" strokeWidth="1.5" />
          <polygon points="18,32 24,11 30,32" fill="#EF4444" stroke="#991B1B" strokeWidth="1.5" />
          <polygon points="28,32 34,13 40,32" fill="#EF4444" stroke="#991B1B" strokeWidth="1.5" />
        </>
      );
    case 'spring':
      return (
        <>
          <rect x="10" y="34" width="28" height="6" rx="2" fill="#475569" />
          <path d="M15 34L33 28L15 22L33 16" stroke="#94A3B8" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="8" y="10" width="32" height="8" rx="4" fill="#EC4899" stroke="#9D174D" strokeWidth="2" />
        </>
      );
    case 'key':
      return (
        <>
          <circle cx="16" cy="24" r="8" fill="#FACC15" stroke="#B45309" strokeWidth="2.2" />
          <circle cx="16" cy="24" r="3" fill="#FEF3C7" />
          <rect x="24" y="21.5" width="16" height="5" rx="2" fill="#FACC15" stroke="#B45309" strokeWidth="1.8" />
          <rect x="33" y="26.5" width="4" height="5" rx="1" fill="#FACC15" stroke="#B45309" strokeWidth="1.5" />
        </>
      );
    case 'door':
      return (
        <>
          <rect x="10" y="7" width="28" height="35" rx="4" fill="#B45309" stroke="#451A03" strokeWidth="2" />
          <rect x="15" y="12" width="18" height="12" rx="2" fill="#92400E" />
          <circle cx="31" cy="27" r="3" fill="#FACC15" />
        </>
      );
    case 'portal':
      return (
        <>
          <circle cx="24" cy="24" r="16" fill="#7C3AED" stroke="#4C1D95" strokeWidth="2" />
          <circle cx="24" cy="24" r="10" fill="#A78BFA" />
          <circle cx="24" cy="24" r="5" fill="#F5F3FF" />
        </>
      );
    case 'chest':
      return (
        <>
          <rect x="8" y="13" width="32" height="26" rx="5" fill="#B45309" stroke="#451A03" strokeWidth="2" />
          <path d="M8 22H40" stroke="#FACC15" strokeWidth="3.5" />
          <rect x="20" y="19" width="8" height="8" rx="2" fill="#FACC15" stroke="#78350F" strokeWidth="1.5" />
        </>
      );
    case 'finish':
      return (
        <>
          <rect x="12" y="8" width="4" height="32" rx="2" fill="#334155" />
          <polygon points="16,9 39,16 16,24" fill="#10B981" stroke="#065F46" strokeWidth="2" strokeLinejoin="round" />
        </>
      );
    case 'sword':
    case 'laser_sword':
      return (
        <>
          <rect x="21" y="7" width="6" height="22" rx="3" fill={visual === 'laser_sword' ? '#22D3EE' : '#CBD5E1'} stroke={visual === 'laser_sword' ? '#0891B2' : '#475569'} strokeWidth="2" />
          <rect x="14" y="28" width="20" height="5" rx="2.5" fill="#F59E0B" stroke="#78350F" strokeWidth="1.5" />
          <rect x="21" y="33" width="6" height="8" rx="2" fill="#475569" />
        </>
      );
    case 'meadow':
      return (
        <>
          <rect x="6" y="8" width="36" height="32" rx="7" fill="#38BDF8" stroke="#0284C7" strokeWidth="2" />
          <circle cx="16" cy="17" r="4" fill="#FEF08A" />
          <path d="M6 31Q16 22 26 30T42 29V40H6Z" fill="#22C55E" />
        </>
      );
    case 'forest':
      return (
        <>
          <rect x="6" y="8" width="36" height="32" rx="7" fill="#065F46" stroke="#064E3B" strokeWidth="2" />
          <polygon points="17,13 10,29 24,29" fill="#34D399" />
          <polygon points="31,15 24,31 38,31" fill="#10B981" />
          <rect x="15" y="29" width="4" height="7" fill="#78350F" />
          <rect x="29" y="31" width="4" height="6" fill="#78350F" />
        </>
      );
    case 'space':
    case 'space_flight':
      return (
        <>
          <rect x="6" y="8" width="36" height="32" rx="7" fill="#1E1B4B" stroke="#4338CA" strokeWidth="2" />
          <circle cx="16" cy="18" r="2" fill="#FDE047" />
          <circle cx="33" cy="15" r="1.5" fill="#FFFFFF" />
          <circle cx="26" cy="27" r="6" fill="#818CF8" />
          <ellipse cx="26" cy="27" rx="11" ry="3" stroke="#E0E7FF" strokeWidth="1.6" />
        </>
      );
    case 'dungeon':
    case 'maze':
      return (
        <>
          <rect x="6" y="8" width="36" height="32" rx="7" fill="#334155" stroke="#0F172A" strokeWidth="2" />
          <path d="M14 15H34V25H20V33H34" stroke="#94A3B8" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case 'jump':
    case 'double_jump':
      return (
        <>
          <rect x="7" y="8" width="34" height="32" rx="8" fill="#FEF3C7" stroke="#D97706" strokeWidth="2" />
          <path d="M24 31V15M17 22L24 15L31 22" stroke="#D97706" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          {visual === 'double_jump' && (
            <path d="M17 29L24 22L31 29" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          )}
        </>
      );
    case 'jetpack':
      return (
        <>
          <rect x="11" y="10" width="11" height="22" rx="4" fill="#EF4444" stroke="#7F1D1D" strokeWidth="2" />
          <rect x="26" y="10" width="11" height="22" rx="4" fill="#EF4444" stroke="#7F1D1D" strokeWidth="2" />
          <polygon points="13,33 16.5,42 20,33" fill="#FACC15" />
          <polygon points="28,33 31.5,42 35,33" fill="#FACC15" />
        </>
      );
    case 'magnet':
      return (
        <path
          d="M14 12V24C14 30 18.5 34 24 34C29.5 34 34 30 34 24V12"
          stroke="#EC4899"
          strokeWidth="6"
          strokeLinecap="round"
        />
      );
    case 'speed':
      return (
        <>
          <rect x="7" y="8" width="34" height="32" rx="8" fill="#ECFEFF" stroke="#0891B2" strokeWidth="2" />
          <polygon points="26,11 16,25 23,25 21,37 33,22 25,22" fill="#06B6D4" />
        </>
      );
    case 'health':
      return (
        <path
          d="M24 38C24 38 9 28.5 9 18.5C9 13.5 13 10 17.5 10C20.5 10 22.8 11.7 24 13.8C25.2 11.7 27.5 10 30.5 10C35 10 39 13.5 39 18.5C39 28.5 24 38 24 38Z"
          fill="#F43F5E"
          stroke="#9F1239"
          strokeWidth="2"
        />
      );
    case 'platformer':
      return (
        <>
          <rect x="7" y="8" width="34" height="32" rx="8" fill="#EEF2FF" stroke="#4F46E5" strokeWidth="2" />
          <rect x="11" y="29" width="12" height="5" rx="2" fill="#22C55E" />
          <rect x="25" y="21" width="12" height="5" rx="2" fill="#22C55E" />
          <rect x="14" y="17" width="8" height="8" rx="2" fill="#F97316" />
        </>
      );
    case 'runner':
      return (
        <>
          <rect x="7" y="8" width="34" height="32" rx="8" fill="#F5F3FF" stroke="#7C3AED" strokeWidth="2" />
          <path d="M12 20H24M10 26H20" stroke="#7C3AED" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="26" y="17" width="10" height="10" rx="3" fill="#3B82F6" />
          <line x1="10" y1="33" x2="38" y2="33" stroke="#10B981" strokeWidth="3" strokeLinecap="round" />
        </>
      );
    default:
      return (
        <>
          <rect x="8" y="8" width="32" height="32" rx="8" fill="#FEF3C7" stroke="#D97706" strokeWidth="2" />
          <circle cx="24" cy="24" r="7" fill="#F59E0B" />
        </>
      );
  }
}
