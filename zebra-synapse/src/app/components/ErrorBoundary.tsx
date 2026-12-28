import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertCircle, RefreshCw, RotateCcw, ShieldAlert } from "lucide-react";
import { Brand } from "./Brand";
import "../../styles/account.css";
import { safeLocalStorage, safeSessionStorage } from "../../lib/safeStorage";

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  fullPage?: boolean;
  componentName?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  confirmReset: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null, confirmReset: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error, confirmReset: false };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error(`[ErrorBoundary] Caught error in ${this.props.componentName || "Component"}:`, error, errorInfo);
  }

  handleRetry = (): void => {
    this.setState({ hasError: false, error: null, confirmReset: false });
    this.props.onReset?.();
  };

  handleFullReset = (): void => {
    try {
      safeLocalStorage.clear();
      safeSessionStorage.clear();
    } catch {
      // ignore
    }
    window.location.href = "/";
  };

  handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      if (this.props.fullPage) {
        const { confirmReset, error } = this.state;
        return (
          <main className="account-screen account-status">
            <a href="/" aria-label="Zebra Synapse home"><Brand /></a>
            <section className="account-card" role="alert">
              <span className="account-symbol"><ShieldAlert size={23} /></span>
              <h1 className="account-title">Workspace display interrupted</h1>
              <p className="account-subtitle">This page couldn’t load. Try reloading the workspace.</p>
              {error?.message && (
                <details className="account-diagnostics">
                  <summary>Technical details</summary>
                  <code>{error.message}</code>
                </details>
              )}
              {confirmReset ? (
                <>
                  <p className="account-note">Resetting clears saved browser data for this site, including local changes, and signs you out.</p>
                  <div className="account-contact-actions">
                    <button type="button" className="account-action" onClick={() => this.setState({ confirmReset: false })}>Cancel</button>
                    <button type="button" className="account-secondary" onClick={this.handleFullReset}>Clear & sign out</button>
                  </div>
                </>
              ) : (
                <div className="account-contact-actions">
                  <button type="button" className="account-action" onClick={this.handleReload}>
                    <RefreshCw size={17} /> Reload workspace
                  </button>
                  <button type="button" className="account-secondary" onClick={() => this.setState({ confirmReset: true })}>
                    <RotateCcw size={17} /> Reset cache
                  </button>
                </div>
              )}
            </section>
          </main>
        );
      }

      return (
        <div role="alert" className="account-inline-error">
          <AlertCircle size={20} />
          <div>
            <strong>{this.props.componentName ? `${this.props.componentName} unavailable` : "This section couldn’t load"}</strong>
            <p>{this.state.error?.message || "Please try again."}</p>
          </div>
          <button type="button" onClick={this.handleRetry} className="account-secondary">
            <RefreshCw size={15} /> Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
