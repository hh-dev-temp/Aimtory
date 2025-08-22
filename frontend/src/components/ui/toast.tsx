import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { X, CheckCircle, AlertCircle, AlertTriangle, Info } from "lucide-react"
import { Button } from "./button"

const toastVariants = cva(
  "group pointer-events-auto relative flex w-full items-center justify-between space-x-2 overflow-hidden rounded-lg border p-4 pr-6 shadow-2xl backdrop-blur-sm transition-all transform hover:scale-105 data-[swipe=cancel]:translate-x-0 data-[swipe=end]:translate-x-[var(--radix-toast-swipe-end-x)] data-[swipe=move]:translate-x-[var(--radix-toast-swipe-move-x)] data-[swipe=move]:transition-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[swipe=end]:animate-out data-[state=closed]:fade-out-80 data-[state=closed]:slide-out-to-right-full data-[state=open]:slide-in-from-top-full data-[state=open]:sm:slide-in-from-bottom-full",
  {
    variants: {
      variant: {
        default: "border bg-white/90 text-gray-900 shadow-xl",
        success: "border-green-300 bg-gradient-to-r from-green-50 to-emerald-50 text-green-900 shadow-green-200/50 ring-2 ring-green-200/30",
        destructive: "border-red-300 bg-gradient-to-r from-red-50 to-pink-50 text-red-900 shadow-red-200/50 ring-2 ring-red-200/30",
        warning: "border-yellow-300 bg-gradient-to-r from-yellow-50 to-orange-50 text-yellow-900 shadow-yellow-200/50 ring-2 ring-yellow-200/30",
        info: "border-blue-300 bg-gradient-to-r from-blue-50 to-cyan-50 text-blue-900 shadow-blue-200/50 ring-2 ring-blue-200/30",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface ToastProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof toastVariants> {
  /**
   * Toast title
   */
  title?: string
  /**
   * Toast description/message
   */
  description?: string
  /**
   * Whether to show a close button
   */
  closable?: boolean
  /**
   * Auto-dismiss timeout in milliseconds (0 = no auto-dismiss)
   */
  duration?: number
  /**
   * Callback fired when toast is dismissed
   */
  onDismiss?: () => void
  /**
   * Custom icon to display
   */
  icon?: React.ReactNode
  /**
   * Action button props
   */
  action?: {
    label: string
    onClick: () => void
  }
}

const variantIcons = {
  default: null,
  success: CheckCircle,
  destructive: AlertCircle,
  warning: AlertTriangle,
  info: Info,
}

/**
 * A customizable toast notification component with auto-dismiss and action support.
 * Features different variants for success, error, warning, and info states.
 * 
 * @example
 * ```tsx
 * <Toast 
 *   variant="success" 
 *   title="Document processed" 
 *   description="Your document has been successfully analyzed"
 *   duration={5000}
 * />
 * 
 * <Toast 
 *   variant="destructive" 
 *   title="Upload failed" 
 *   action={{ label: "Retry", onClick: () => retryUpload() }}
 * />
 * ```
 */
const Toast = React.forwardRef<HTMLDivElement, ToastProps>(
  ({ 
    className, 
    variant, 
    title, 
    description, 
    closable = true,
    duration = 5000,
    onDismiss,
    icon,
    action,
    ...props 
  }, ref) => {
    const [isVisible, setIsVisible] = React.useState(true)
    const timeoutRef = React.useRef<NodeJS.Timeout>()

    // Auto-dismiss timer
    React.useEffect(() => {
      if (duration > 0) {
        timeoutRef.current = setTimeout(() => {
          handleDismiss()
        }, duration)
      }

      return () => {
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current)
        }
      }
    }, [duration])

    const handleDismiss = React.useCallback(() => {
      setIsVisible(false)
      onDismiss?.()
    }, [onDismiss])

    const IconComponent = icon ? null : variantIcons[variant || 'default']

    if (!isVisible) return null

    return (
      <div
        className={cn(toastVariants({ variant }), className)}
        ref={ref}
        {...props}
      >
        <div className="flex items-start space-x-3 flex-1">
          {(icon || IconComponent) && (
            <div className="flex-shrink-0 mt-0.5">
              {icon || (IconComponent && <IconComponent className="h-4 w-4" />)}
            </div>
          )}
          <div className="flex-1 space-y-1">
            {title && (
              <div className="text-sm font-semibold">{title}</div>
            )}
            {description && (
              <div className="text-sm opacity-90">{description}</div>
            )}
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {action && (
            <Button
              variant="outline"
              size="sm"
              onClick={action.onClick}
              className="h-8 px-3 text-xs"
            >
              {action.label}
            </Button>
          )}
          {closable && (
            <Button
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0 hover:bg-transparent"
              onClick={handleDismiss}
            >
              <X className="h-3 w-3" />
            </Button>
          )}
        </div>
      </div>
    )
  }
)
Toast.displayName = "Toast"

/**
 * Simple toast container for managing multiple toasts
 */
export interface ToastContainerProps {
  className?: string
  position?: "top-left" | "top-right" | "bottom-left" | "bottom-right" | "top-center" | "bottom-center"
  children: React.ReactNode
}

const ToastContainer: React.FC<ToastContainerProps> = ({ 
  className, 
  position = "top-right",
  children 
}) => {
  const positionClasses = {
    "top-left": "top-4 left-4",
    "top-right": "top-4 right-4", 
    "bottom-left": "bottom-4 left-4",
    "bottom-right": "bottom-4 right-4",
    "top-center": "top-4 left-1/2 -translate-x-1/2",
    "bottom-center": "bottom-4 left-1/2 -translate-x-1/2",
  }

  return (
    <div 
      className={cn(
        "fixed z-50 flex flex-col space-y-2 max-w-sm w-full",
        positionClasses[position],
        className
      )}
    >
      {children}
    </div>
  )
}

export { Toast, ToastContainer, toastVariants }