import React from 'react';
import { cn } from '@/design-system/cn';

export type ContainerWidth = 'narrow' | 'default' | 'wide' | 'full';

export interface ContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  width?: ContainerWidth;
  as?: 'div' | 'section' | 'article' | 'header' | 'footer';
}

const widthMap: Record<ContainerWidth, string> = {
  narrow: 'max-w-[var(--df-width-narrow)]',
  default: 'max-w-[var(--df-width-default)]',
  wide: 'max-w-[var(--df-width-wide)]',
  full: 'max-w-none',
};

export const Container: React.FC<ContainerProps> = ({
  width = 'default',
  as: Component = 'div',
  className,
  children,
  ...props
}) => (
  <Component
    className={cn('mx-auto w-full px-5 sm:px-8 lg:px-10', widthMap[width], className)}
    {...props}
  >
    {children}
  </Component>
);
