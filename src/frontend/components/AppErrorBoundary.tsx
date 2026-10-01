import { Component, type PropsWithChildren } from "react";

export class AppErrorBoundary extends Component<PropsWithChildren, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    const { error } = this.state;
    return error === null ? this.props.children : (
      <main className="p-6">
        <h1>J.E.Q.Q.I. encountered an error</h1>
        <p role="alert">Your data has not been deleted. Reload the app to try again.</p>
        <pre className="whitespace-pre-wrap">{error.stack ?? error.message}</pre>
        <button type="button" onClick={() => window.location.reload()}>Reload J.E.Q.Q.I.</button>
      </main>
    );
  }
}
