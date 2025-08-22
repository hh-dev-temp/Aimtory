import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const progressBarVariants = cva(
  "relative overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700 shadow-inner",
  {
    variants: {
      size: {
        sm: "h-2",
        default: "h-3",
        lg: "h-4",
        xl: "h-6",
      },
    },
    defaultVariants: {
      size: "default",
    },
  }
)

const progressFillVariants = cva(
  "h-full rounded-full transition-all duration-500 ease-out relative overflow-hidden",
  {
    variants: {
      variant: {
        default: "bg-gradient-to-r from-blue-400 to-blue-600 shadow-lg shadow-blue-200",
        success: "bg-gradient-to-r from-green-400 to-green-600 shadow-lg shadow-green-200",
        warning: "bg-gradient-to-r from-yellow-400 to-yellow-600 shadow-lg shadow-yellow-200",
        destructive: "bg-gradient-to-r from-red-400 to-red-600 shadow-lg shadow-red-200",
        info: "bg-gradient-to-r from-cyan-400 to-cyan-600 shadow-lg shadow-cyan-200",
        fancy: "bg-gradient-to-r from-purple-400 via-pink-500 to-red-500 shadow-lg shadow-purple-200",
      },
      animated: {
        true: "before:absolute before:inset-0 before:bg-gradient-to-r before:from-transparent before:via-white/30 before:to-transparent before:translate-x-[-100%] before:animate-shimmer",
        false: "",
      },
    },
    defaultVariants: {
      variant: "default",
      animated: false,
    },
  }
)

export interface ProgressBarProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof progressBarVariants> {
  /**
   * Progress value between 0 and 100
   */
  value: number
  /**
   * Maximum value (defaults to 100)
   */
  max?: number
  /**
   * Color variant for the progress fill
   */
  variant?: VariantProps<typeof progressFillVariants>["variant"]
  /**
   * Whether to show animated gradient effect
   */
  animated?: boolean
  /**
   * Optional label to display
   */
  label?: string
  /**
   * Whether to show percentage text
   */
  showPercentage?: boolean
}

/**
 * A customizable progress bar component with smooth animations and multiple variants.
 * Supports different sizes, colors, and optional percentage display.
 * 
 * @example
 * ```tsx
 * <ProgressBar value={75} label="Upload Progress" showPercentage />
 * <ProgressBar value={45} variant="success" size="lg" animated />
 * ```
 */
const ProgressBar = React.forwardRef<HTMLDivElement, ProgressBarProps>(
  ({ 
    className, 
    size, 
    variant = "default", 
    value, 
    max = 100, 
    animated = false,
    label,
    showPercentage = false,
    ...props 
  }, ref) => {
    const percentage = Math.min(Math.max((value / max) * 100, 0), 100)
    
    return (
      <div className={cn("w-full space-y-1", className)} ref={ref} {...props}>
        {(label || showPercentage) && (
          <div className="flex justify-between text-sm text-muted-foreground">
            {label && <span>{label}</span>}
            {showPercentage && <span>{Math.round(percentage)}%</span>}
          </div>
        )}
        <div
          className={cn(progressBarVariants({ size }))}
          role="progressbar"
          aria-valuenow={value}
          aria-valuemin={0}
          aria-valuemax={max}
          aria-label={label || `Progress: ${Math.round(percentage)}%`}
        >
          <div
            className={cn(progressFillVariants({ variant, animated }))}
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>
    )
  }
)
ProgressBar.displayName = "ProgressBar"

export { ProgressBar, progressBarVariants, progressFillVariants }