import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const skeletonVariants = cva(
  "animate-pulse rounded-md bg-gradient-to-r from-muted via-muted/50 to-muted bg-[length:200%_100%] animate-shimmer",
  {
    variants: {
      variant: {
        default: "bg-muted",
        light: "bg-muted/30",
        medium: "bg-muted/60",
        strong: "bg-muted/90",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface SkeletonProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof skeletonVariants> {
  /**
   * Whether to show the shimmer animation effect
   */
  shimmer?: boolean
}

/**
 * A basic skeleton loading component with shimmer animation.
 * Use as a building block for more complex skeleton layouts.
 * 
 * @example
 * ```tsx
 * <Skeleton className="h-4 w-[250px]" />
 * <Skeleton className="h-8 w-8 rounded-full" variant="light" />
 * ```
 */
const Skeleton = React.forwardRef<HTMLDivElement, SkeletonProps>(
  ({ className, variant, shimmer = true, ...props }, ref) => {
    return (
      <div
        className={cn(
          skeletonVariants({ variant }),
          !shimmer && "animate-pulse",
          shimmer && "animate-shimmer",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Skeleton.displayName = "Skeleton"

/**
 * Pre-built skeleton components for common UI patterns
 */

/**
 * Skeleton for text content with multiple lines
 */
export interface TextSkeletonProps {
  lines?: number
  className?: string
  lineHeight?: "sm" | "default" | "lg"
  lastLineWidth?: "full" | "3/4" | "1/2" | "1/4"
}

const TextSkeleton: React.FC<TextSkeletonProps> = ({ 
  lines = 3, 
  className,
  lineHeight = "default",
  lastLineWidth = "3/4"
}) => {
  const heights = {
    sm: "h-3",
    default: "h-4", 
    lg: "h-5"
  }
  
  const widths = {
    full: "w-full",
    "3/4": "w-3/4",
    "1/2": "w-1/2", 
    "1/4": "w-1/4"
  }

  return (
    <div className={cn("space-y-2", className)}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          className={cn(
            heights[lineHeight],
            i === lines - 1 ? widths[lastLineWidth] : "w-full"
          )}
        />
      ))}
    </div>
  )
}

/**
 * Skeleton for card-like content with header and body
 */
export interface CardSkeletonProps {
  className?: string
  showAvatar?: boolean
  showHeader?: boolean
  bodyLines?: number
}

const CardSkeleton: React.FC<CardSkeletonProps> = ({
  className,
  showAvatar = false,
  showHeader = true,
  bodyLines = 3
}) => {
  return (
    <div className={cn("space-y-4 p-4", className)}>
      {(showAvatar || showHeader) && (
        <div className="flex items-center space-x-3">
          {showAvatar && <Skeleton className="h-10 w-10 rounded-full" />}
          {showHeader && (
            <div className="space-y-2 flex-1">
              <Skeleton className="h-4 w-1/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          )}
        </div>
      )}
      <TextSkeleton lines={bodyLines} />
    </div>
  )
}

/**
 * Skeleton for table rows
 */
export interface TableSkeletonProps {
  rows?: number
  columns?: number
  className?: string
  showHeader?: boolean
}

const TableSkeleton: React.FC<TableSkeletonProps> = ({
  rows = 5,
  columns = 4,
  className,
  showHeader = true
}) => {
  return (
    <div className={cn("space-y-3", className)}>
      {showHeader && (
        <div className="flex space-x-4">
          {Array.from({ length: columns }).map((_, i) => (
            <Skeleton key={`header-${i}`} className="h-4 flex-1" />
          ))}
        </div>
      )}
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={`row-${rowIndex}`} className="flex space-x-4">
          {Array.from({ length: columns }).map((_, colIndex) => (
            <Skeleton key={`cell-${rowIndex}-${colIndex}`} className="h-8 flex-1" />
          ))}
        </div>
      ))}
    </div>
  )
}

/**
 * Skeleton for document/file list items
 */
export interface DocumentSkeletonProps {
  count?: number
  className?: string
  showThumbnail?: boolean
}

const DocumentSkeleton: React.FC<DocumentSkeletonProps> = ({
  count = 3,
  className,
  showThumbnail = true
}) => {
  return (
    <div className={cn("space-y-4", className)}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex items-center space-x-4 p-4 border rounded-lg">
          {showThumbnail && (
            <Skeleton className="h-12 w-12 rounded-md flex-shrink-0" />
          )}
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
            <div className="flex space-x-2">
              <Skeleton className="h-2 w-16" />
              <Skeleton className="h-2 w-20" />
            </div>
          </div>
          <Skeleton className="h-8 w-20" />
        </div>
      ))}
    </div>
  )
}

export { 
  Skeleton, 
  TextSkeleton, 
  CardSkeleton, 
  TableSkeleton, 
  DocumentSkeleton,
  skeletonVariants 
}