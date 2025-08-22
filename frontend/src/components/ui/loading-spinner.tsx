import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const spinnerVariants = cva(
  "animate-spin rounded-full border-solid",
  {
    variants: {
      size: {
        sm: "h-4 w-4 border-2",
        default: "h-6 w-6 border-2",
        lg: "h-10 w-10 border-4",
        xl: "h-16 w-16 border-4",
      },
      variant: {
        default: "border-blue-200 border-t-blue-600",
        secondary: "border-gray-200 border-t-gray-600",
        success: "border-green-200 border-t-green-600",
        warning: "border-yellow-200 border-t-yellow-600",
        fancy: "border-gradient-to-r from-blue-400 via-purple-500 to-pink-500 border-t-transparent animate-pulse",
      },
    },
    defaultVariants: {
      size: "default",
      variant: "default",
    },
  }
)

export interface LoadingSpinnerProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof spinnerVariants> {
  /**
   * Optional text to display below the spinner
   */
  text?: string
  /**
   * Whether to center the spinner in its container
   */
  centered?: boolean
}

/**
 * A customizable loading spinner component with multiple sizes and variants.
 * Uses CSS animations for smooth rotation and integrates with the design system.
 * 
 * @example
 * ```tsx
 * <LoadingSpinner size="lg" text="Processing document..." />
 * <LoadingSpinner variant="secondary" centered />
 * ```
 */
const LoadingSpinner = React.forwardRef<HTMLDivElement, LoadingSpinnerProps>(
  ({ className, size, variant, text, centered = false, ...props }, ref) => {
    const containerClasses = cn(
      "flex flex-col items-center gap-3",
      centered && "justify-center min-h-[100px]",
      className
    )

    return (
      <div className={containerClasses} ref={ref} {...props}>
        {/* Multiple spinners for fancy effect */}
        <div className="relative flex items-center justify-center">
          <div
            className={cn(spinnerVariants({ size, variant }))}
            role="status"
            aria-label={text || "Loading"}
          />
          {/* Inner spinning element for double-spin effect */}
          {(size === 'lg' || size === 'xl') && (
            <div 
              className={cn(
                "absolute animate-spin rounded-full border-solid border-2",
                size === 'lg' ? "h-6 w-6" : "h-10 w-10",
                "border-transparent border-t-blue-400 opacity-60"
              )}
              style={{ animationDirection: 'reverse', animationDuration: '1.5s' }}
            />
          )}
        </div>
        
        {text && (
          <div className="text-center">
            <div className="text-sm font-medium text-foreground animate-pulse">
              {text}
            </div>
            {/* Fancy loading dots */}
            <div className="flex justify-center mt-1 space-x-1">
              <div className="w-1 h-1 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
              <div className="w-1 h-1 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
              <div className="w-1 h-1 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
            </div>
          </div>
        )}
      </div>
    )
  }
)
LoadingSpinner.displayName = "LoadingSpinner"

export { LoadingSpinner, spinnerVariants }