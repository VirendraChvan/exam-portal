

interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export default function Spinner({ size = 'md', className = '' }: SpinnerProps) {
  const cls = size === 'lg' ? 'spinner spinner-lg' : size === 'sm' ? 'spinner' : 'spinner';
  return <div className={`${cls} ${className}`} role="status" aria-label="Loading..." />;
}
