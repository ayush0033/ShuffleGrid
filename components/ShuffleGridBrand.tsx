import ShuffleGridLogo from './ShuffleGridLogo';

export default function ShuffleGridBrand({ size = 32, className = '' }: { size?: number; className?: string }) {
  return <span className={`shufflegrid-brand ${className}`} aria-label="ShuffleGrid">
    <ShuffleGridLogo size={size}/><span>shuffle<span>Grid</span></span>
  </span>;
}
