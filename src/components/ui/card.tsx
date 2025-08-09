import * as React from 'react';
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from '@/lib/utils';

const cardVariants = cva(
  "rounded-design-lg border bg-neutral-white text-neutral-900 transition-all duration-base",
  {
    variants: {
      variant: {
        default: "border-neutral-200 shadow-design-base hover:shadow-design-md",
        elevated: "border-neutral-200 shadow-design-lg hover:shadow-design-xl",
        outlined: "border-neutral-300 shadow-none hover:border-neutral-400",
        filled: "border-transparent bg-neutral-50 shadow-none hover:bg-neutral-100",
        interactive: "border-neutral-200 shadow-design-base hover:shadow-design-lg hover:border-primary-200 cursor-pointer group",
        gradient: "border-transparent bg-gradient-to-br from-primary-50 to-accent-blue-50 shadow-design-base hover:shadow-design-md",
      },
      padding: {
        none: "p-0",
        sm: "p-4",
        md: "p-6",
        lg: "p-8",
      }
    },
    defaultVariants: {
      variant: "default",
      padding: "md",
    },
  }
)

export interface CardProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof cardVariants> {
  hover?: boolean
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant, padding, hover, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        cardVariants({ variant, padding }),
        hover && "transform hover:scale-[1.02] active:scale-[0.98]",
        className
      )}
      {...props}
    />
  )
)
Card.displayName = "Card"

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { noPadding?: boolean }
>(({ className, noPadding, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "flex flex-col space-y-1.5",
      !noPadding && "p-6",
      className
    )}
    {...props}
  />
));
CardHeader.displayName = 'CardHeader';

const CardTitle = React.forwardRef<
  HTMLHeadingElement,
  React.HTMLAttributes<HTMLHeadingElement> & { level?: 1 | 2 | 3 | 4 | 5 | 6 }
>(({ className, level = 3, children, ...props }, ref) => {
  const titleProps = {
    ref,
    className: cn(
      "font-primary font-semibold leading-none tracking-tight text-neutral-900",
      level === 1 && "text-3xl",
      level === 2 && "text-2xl", 
      level === 3 && "text-xl",
      level === 4 && "text-lg",
      level === 5 && "text-base",
      level === 6 && "text-sm",
      className
    ),
    ...props
  };

  switch (level) {
    case 1:
      return <h1 {...titleProps}>{children}</h1>;
    case 2:
      return <h2 {...titleProps}>{children}</h2>;
    case 3:
      return <h3 {...titleProps}>{children}</h3>;
    case 4:
      return <h4 {...titleProps}>{children}</h4>;
    case 5:
      return <h5 {...titleProps}>{children}</h5>;
    case 6:
      return <h6 {...titleProps}>{children}</h6>;
    default:
      return <h3 {...titleProps}>{children}</h3>;
  }
});
CardTitle.displayName = 'CardTitle';

const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn("text-sm text-neutral-600 font-primary", className)}
    {...props}
  />
));
CardDescription.displayName = 'CardDescription';

const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { noPadding?: boolean }
>(({ className, noPadding, ...props }, ref) => (
  <div 
    ref={ref} 
    className={cn(
      !noPadding && "p-6 pt-0",
      className
    )} 
    {...props} 
  />
));
CardContent.displayName = 'CardContent';

const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { noPadding?: boolean }
>(({ className, noPadding, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "flex items-center",
      !noPadding && "p-6 pt-0",
      className
    )}
    {...props}
  />
));
CardFooter.displayName = 'CardFooter';

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent };
