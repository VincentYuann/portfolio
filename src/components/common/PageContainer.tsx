import React from 'react';

export const CANVAS_WIDTH = {
  wide: 'max-w-[1536px]',
  container: 'w-full max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8',
  prose: 'max-w-prose',
  measure: 'max-w-3xl',
  compact: 'max-w-xl mx-auto',
} as const;

interface PageContainerProps {
  children: React.ReactNode;
  className?: string;
  as?: React.ElementType;
}

export const PageContainer: React.FC<PageContainerProps> = ({
  children,
  className = '',
  as: Component = 'div',
}) => {
  return (
    <Component className={`${CANVAS_WIDTH.container} ${className}`}>
      {children}
    </Component>
  );
};
