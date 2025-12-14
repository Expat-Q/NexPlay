// src/components/ErrorBoundary.tsx
import React from "react";

interface Props {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: undefined };
  }

  static getDerivedStateFromError(error: Error) {
    console.error("ErrorBoundary caught an error:", error);
    // Handle WalletConnect socket errors specifically
    if (error.message.includes("Socket stalled") || error.message.includes("wss://relay.walletconnect.org")) {
      console.log("Suppressing WalletConnect socket error to prevent UI crash");
      return { hasError: true, error };
    }
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    // Log the error to an error reporting service
    console.error("Uncaught error:", error, errorInfo);
    
    // Specifically handle WalletConnect socket errors
    if (error.message.includes("Socket stalled") || error.message.includes("wss://relay.walletconnect.org")) {
      console.log("Handled WalletConnect socket error gracefully");
    }
  }

  render() {
    if (this.state.hasError) {
      // For WalletConnect errors, we still render the children but log the error
      if (this.state.error?.message.includes("Socket stalled") || 
          this.state.error?.message.includes("wss://relay.walletconnect.org")) {
        console.log("Rendering children despite WalletConnect socket error");
        return this.props.children;
      }
      
      // Render fallback UI if provided, otherwise render nothing
      return this.props.fallback || null;
    }

    return this.props.children;
  }
}

export default ErrorBoundary;