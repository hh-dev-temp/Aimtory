import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const statusIndicatorVariants = cva(
  "inline-flex items-center justify-center rounded-full relative",
  {
    variants: {
      variant: {
        success: "bg-green-500 shadow-lg shadow-green-200 animate-glow text-green-500",
        error: "bg-red-500 shadow-lg shadow-red-200 animate-glow text-red-500", 
        warning: "bg-yellow-500 shadow-lg shadow-yellow-200 animate-glow text-yellow-500",
        info: "bg-blue-500 shadow-lg shadow-blue-200 animate-glow text-blue-500",
        pending: "bg-gray-400 animate-pulse",
        processing: "bg-gradient-to-r from-purple-400 to-pink-500 animate-pulse shadow-lg shadow-purple-200",
      },
      size: {
        sm: "h-2 w-2",
        default: "h-3 w-3", 
        lg: "h-5 w-5",
        xl: "h-6 w-6",
      },
    },
    defaultVariants: {
      variant: "info",
      size: "default",
    },
  }
)

const statusContainerVariants = cva(
  "inline-flex items-center gap-2",
  {
    variants: {
      layout: {
        horizontal: "flex-row",
        vertical: "flex-col items-start",
      },
    },
    defaultVariants: {
      layout: "horizontal",
    },
  }
)

export interface StatusIndicatorProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof statusIndicatorVariants> {
  /**
   * Status label text
   */
  label?: string
  /**
   * Additional description text
   */
  description?: string
  /**
   * Layout orientation
   */
  layout?: VariantProps<typeof statusContainerVariants>["layout"]
  /**
   * Whether to show pulsing animation for processing states
   */
  pulse?: boolean
}

/**
 * A status indicator component showing current state with colored dots and optional labels.
 * Perfect for showing connection status, processing states, or any status information.
 * 
 * @example
 * ```tsx
 * <StatusIndicator variant="success" label="Connected" />
 * <StatusIndicator variant="processing" label="Processing document..." pulse />
 * <StatusIndicator 
 *   variant="error" 
 *   label="Connection failed"
 *   description="Unable to reach the server"
 *   layout="vertical"
 * />
 * ```
 */
const StatusIndicator = React.forwardRef<HTMLDivElement, StatusIndicatorProps>(
  ({ 
    className, 
    variant, 
    size, 
    label, 
    description,
    layout = "horizontal",
    pulse,
    ...props 
  }, ref) => {
    return (
      <div
        className={cn(statusContainerVariants({ layout }), className)}
        ref={ref}
        {...props}
      >
        <div className="relative">
          {/* Animated outer ring for fancy effect */}
          {(variant === 'success' || variant === 'error' || variant === 'processing') && (
            <div
              className={cn(
                "absolute inset-0 rounded-full animate-ping opacity-30",
                variant === 'success' && "bg-green-400",
                variant === 'error' && "bg-red-400",
                variant === 'processing' && "bg-purple-400",
                size === 'sm' && "h-2 w-2",
                size === 'default' && "h-3 w-3",
                size === 'lg' && "h-5 w-5",
                size === 'xl' && "h-6 w-6"
              )}
            />
          )}
          <div
            className={cn(
              statusIndicatorVariants({ variant, size }),
              pulse && "animate-pulse",
              variant === "processing" && !pulse && "animate-pulse"
            )}
            role="status"
            aria-label={label || `Status: ${variant}`}
          />
        </div>
        {(label || description) && (
          <div className="flex flex-col">
            {label && (
              <span className="text-sm font-medium text-foreground">
                {label}
              </span>
            )}
            {description && (
              <span className="text-xs text-muted-foreground">
                {description}
              </span>
            )}
          </div>
        )}
      </div>
    )
  }
)
StatusIndicator.displayName = "StatusIndicator"

/**
 * Pre-built status indicators for common application states
 */
export const ConnectionStatus: React.FC<{
  isConnected: boolean
  className?: string
}> = ({ isConnected, className }) => (
  <StatusIndicator
    variant={isConnected ? "success" : "error"}
    label={isConnected ? "Connected" : "Disconnected"}
    description={isConnected ? "Backend server is reachable" : "Cannot reach backend server"}
    className={className}
  />
)

export const ProcessingStatus: React.FC<{
  isProcessing: boolean
  label?: string
  className?: string
}> = ({ isProcessing, label = "Processing", className }) => (
  <StatusIndicator
    variant={isProcessing ? "processing" : "success"}
    label={isProcessing ? label : "Complete"}
    className={className}
  />
)

export const UploadStatus: React.FC<{
  status: "idle" | "uploading" | "success" | "error"
  className?: string
}> = ({ status, className }) => {
  const statusConfig = {
    idle: { variant: "pending" as const, label: "Ready to upload" },
    uploading: { variant: "processing" as const, label: "Uploading..." },
    success: { variant: "success" as const, label: "Upload complete" },
    error: { variant: "error" as const, label: "Upload failed" },
  }

  const config = statusConfig[status]
  return (
    <StatusIndicator
      variant={config.variant}
      label={config.label}
      className={className}
    />
  )
}

export { StatusIndicator, statusIndicatorVariants, statusContainerVariants }