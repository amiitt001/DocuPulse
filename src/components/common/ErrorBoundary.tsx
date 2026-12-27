import { Component, type ReactNode } from 'react';

export class ErrorBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main role="alert" className="mx-auto max-w-md p-8">
        <h1 className="text-xl font-semibold">DocuPulse couldn’t open this screen.</h1>
        <p className="my-4">Restarting the preview will reset temporary changes.</p>
        <button className="rounded-xl bg-black px-4 py-2 text-white"
          onClick={() => this.setState({ failed: false })}>
          Restart preview
        </button>
      </main>
    );
  }
}
