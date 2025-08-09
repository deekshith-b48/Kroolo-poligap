import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap font-primary font-medium transition-all duration-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 relative overflow-hidden group",
  {
    variants: {
      variant: {
        primary: "bg-primary-500 text-neutral-white hover:bg-primary-600 focus-visible:ring-primary-500 shadow-design-base hover:shadow-design-md active:scale-[0.98]",
        secondary: "bg-neutral-100 text-neutral-900 hover:bg-neutral-200 focus-visible:ring-neutral-500 border border-neutral-200 hover:border-neutral-300",
        accent: "bg-accent-blue-500 text-neutral-white hover:bg-accent-blue-600 focus-visible:ring-accent-blue-500 shadow-design-base hover:shadow-design-md active:scale-[0.98]",
        success: "bg-accent-green-500 text-neutral-white hover:bg-accent-green-600 focus-visible:ring-accent-green-500 shadow-design-base hover:shadow-design-md active:scale-[0.98]",
        danger: "bg-accent-red-500 text-neutral-white hover:bg-accent-red-600 focus-visible:ring-accent-red-500 shadow-design-base hover:shadow-design-md active:scale-[0.98]",
        outline: "border border-primary-500 text-primary-500 hover:bg-primary-50 focus-visible:ring-primary-500 bg-transparent",
        ghost: "hover:bg-neutral-100 text-neutral-700 focus-visible:ring-neutral-500 bg-transparent",
        link: "text-primary-500 underline-offset-4 hover:underline focus-visible:ring-primary-500 bg-transparent p-0 h-auto",
        transparent: "bg-transparent text-neutral-700 hover:bg-neutral-50 focus-visible:ring-neutral-500 border border-transparent hover:border-neutral-200"
      },
      size: {
        xs: "h-7 px-2 text-xs rounded-design-sm",
        sm: "h-8 px-3 text-sm rounded-design-sm",
        md: "h-10 px-4 text-base rounded-design-md",
        lg: "h-12 px-6 text-lg rounded-design-lg",
        xl: "h-14 px-8 text-xl rounded-design-lg",
        icon: "h-10 w-10 rounded-design-md",
        "icon-sm": "h-8 w-8 rounded-design-sm",
        "icon-lg": "h-12 w-12 rounded-design-lg"
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
  loading?: boolean
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, leftIcon, rightIcon, children, disabled, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || loading}
        {...props}
      >
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-inherit">
            <div className="animate-spin rounded-full h-4 w-4 border-2 border-current border-t-transparent"></div>
          </div>
        )}
        <div className={cn("flex items-center gap-2", loading && "opacity-0")}>
          {leftIcon && <span className="text-current">{leftIcon}</span>}
          {children}
          {rightIcon && <span className="text-current">{rightIcon}</span>}
        </div>
        
        {/* Ripple effect overlay */}
        <div className="absolute inset-0 opacity-0 group-active:opacity-20 bg-neutral-white rounded-inherit transition-opacity duration-fast pointer-events-none"></div>
      </Comp>
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants };
