export default function ShuffleGridLogo({ size = 34, className = '' }: { size?: number; className?: string }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 68 64" role="img" aria-label="ShuffleGrid logo" fill="none">
    <path d="M20 32h13a7 7 0 0 0 7-7v-3a7 7 0 0 1 7-7h3M20 32h13a7 7 0 0 1 7 7v3a7 7 0 0 0 7 7h3" stroke="#ff6500" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/>
    <rect x="2" y="23" width="18" height="18" rx="4" fill="#ff6500"/>
    <rect x="50" y="6" width="18" height="18" rx="4" fill="#ff6500"/>
    <rect x="50" y="40" width="18" height="18" rx="4" fill="#ff6500"/>
  </svg>;
}
