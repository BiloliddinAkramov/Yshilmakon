import { DuotoneIcon } from './DuotoneIcons.tsx';

interface WorkTypeIconProps {
  icon: string;
  className?: string;
}

export function WorkTypeIcon({ icon, className = 'w-5 h-5' }: WorkTypeIconProps) {
  return <DuotoneIcon name={icon} className={className} />;
}
