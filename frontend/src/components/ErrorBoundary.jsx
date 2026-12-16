import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an unhandled error:', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="d-flex justify-content-center align-items-center p-4"
          style={{
            minHeight: '70vh',
            backgroundColor: '#0c0c0e',
            color: '#ededf2'
          }}
        >
          <div
            className="text-center p-5 rounded-4"
            style={{
              maxWidth: '560px',
              backgroundColor: '#16161c',
              border: '1px solid rgba(212, 175, 55, 0.3)',
              boxShadow: '0 20px 50px rgba(0,0,0,0.6)'
            }}
          >
            <div
              className="d-inline-flex align-items-center justify-content-center mb-3"
              style={{
                width: '60px',
                height: '60px',
                borderRadius: '50%',
                backgroundColor: 'rgba(239, 68, 68, 0.15)',
                color: '#ef4444',
                fontSize: '1.8rem'
              }}
            >
              <i className="bi bi-exclamation-triangle"></i>
            </div>

            <h3 style={{ fontFamily: 'var(--font-serif, serif)', color: '#f8f6f0' }}>
              Atelier Notice
            </h3>
            <p className="small mb-3" style={{ color: '#b8b8c8' }}>
              We encountered an unexpected issue while loading this page.
            </p>

            {this.state.error && (
              <div
                className="text-start p-3 rounded mb-4"
                style={{
                  backgroundColor: '#0f0f13',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  fontSize: '0.78rem',
                  fontFamily: 'monospace',
                  color: '#e5be4e',
                  maxHeight: '120px',
                  overflowY: 'auto'
                }}
              >
                {this.state.error.message || String(this.state.error)}
              </div>
            )}

            <div className="d-flex justify-content-center gap-3">
              <button
                className="btn btn-warning px-4 py-2 fw-semibold"
                style={{ backgroundColor: '#d4af37', borderColor: '#d4af37', color: '#000' }}
                onClick={this.handleReload}
              >
                Refresh Page
              </button>
              <button
                className="btn btn-outline-secondary px-4 py-2"
                onClick={this.handleGoHome}
              >
                Return Home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
