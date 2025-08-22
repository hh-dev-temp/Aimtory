import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Button } from "./button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./card"
import { AlertTriangle, RefreshCw } from "lucide-react"

const errorBoundaryVariants = cva("w-full", {
  variants: {
    variant: {
      default: "bg-background text-foreground",
      destructive: "bg-destructive/10 text-destructive-foreground",
      warning: "bg-yellow-50 text-yellow-900 dark:bg-yellow-950 dark:text-yellow-50",
    },
    size: {
      sm: "p-4",
      default: "p-6",
      lg: "p-8",
    },
  },
  defaultVariants: {
    variant: "default",
    size: "default",
  },
})

interface ErrorBoundaryState {
  hasError: boolean
  error?: Error
  errorInfo?: React.ErrorInfo
}

export interface ErrorBoundaryProps
  extends VariantProps<typeof errorBoundaryVariants> {
  /**
   * Child components to render when no error occurs
   */
  children: React.ReactNode
  /**
   * Custom error message to display
   */
  fallbackMessage?: string
  /**
   * Whether to show error details in development
   */
  showDetails?: boolean
  /**
   * Custom fallback component to render on error
   */
  fallback?: React.ComponentType<{ error: Error; resetError: () => void }>
  /**
   * Callback fired when an error occurs
   */
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void
  /**
   * Additional CSS classes
   */
  className?: string
}

/**
 * A React Error Boundary component that catches JavaScript errors anywhere in the child 
 * component tree and displays a fallback UI instead of crashing the entire application.
 * 
 * Features:
 * - Graceful error handling with user-friendly messages
 * - Optional error details display in development
 * - Reset functionality to retry the failed operation
 * - Customizable fallback UI
 * - Error reporting callbacks
 * 
 * @example
 * ```tsx
 * <ErrorBoundary 
 *   fallbackMessage="Something went wrong processing your document"
 *   onError={(error) => console.error('Document error:', error)}
 * >
 *   <DocumentViewer />
 * </ErrorBoundary>
 * ```
 */
class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    this.setState({ errorInfo })
    this.props.onError?.(error, errorInfo)
    
    // Log error in development
    if (process.env.NODE_ENV === 'development') {
      console.error('ErrorBoundary caught an error:', error, errorInfo)
    }
  }

  resetError = () => {
    this.setState({ hasError: false, error: undefined, errorInfo: undefined })
  }

  render() {
    if (this.state.hasError) {
      const { 
        fallback: FallbackComponent, 
        fallbackMessage = "Something went wrong",
        showDetails = process.env.NODE_ENV === 'development',
        variant,
        size,
        className
      } = this.props

      // Use custom fallback component if provided
      if (FallbackComponent && this.state.error) {
        return <FallbackComponent error={this.state.error} resetError={this.resetError} />
      }

      // Default fallback UI
      return (
        <div className={cn(errorBoundaryVariants({ variant, size }), className)}>
          <Card className="max-w-md mx-auto">
            <CardHeader className="text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center mb-4">
                <AlertTriangle className="w-6 h-6 text-destructive" />
              </div>
              <CardTitle className="text-lg">Oops! Something went wrong</CardTitle>
              <CardDescription>{fallbackMessage}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button 
                onClick={this.resetError} 
                className="w-full"
                variant="outline"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Try again
              </Button>
              
              {showDetails && this.state.error && (
                <details className="mt-4">
                  <summary className="cursor-pointer text-sm text-muted-foreground hover:text-foreground">
                    Show error details
                  </summary>
                  <div className="mt-2 p-3 bg-muted rounded-md text-xs font-mono whitespace-pre-wrap overflow-auto max-h-40">
                    {this.state.error.message}
                    {this.state.error.stack && (
                      <>
                        {'\n\nStack trace:\n'}
                        {this.state.error.stack}
                      </>
                    )}
                  </div>
                </details>
              )}
            </CardContent>
          </Card>
        </div>
      )
    }

    return this.props.children
  }
}

export { ErrorBoundary, errorBoundaryVariants }