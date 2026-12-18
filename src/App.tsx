import { Component, lazy, type ErrorInfo, type ReactNode } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import AppShell from '@/components/layout/AppShell';
import { SettingsProvider } from '@/context/SettingsContext';
import { WeatherProvider } from '@/context/WeatherContext';
import Dashboard from '@/pages/Dashboard';

const History = lazy(() => import('@/pages/History'));
const Analytics = lazy(() => import('@/pages/Analytics'));
const Device = lazy(() => import('@/pages/Device'));
const Settings = lazy(() => import('@/pages/Settings'));

/** Prevents a rendering bug from blanking the whole app. Shows no stack traces or configuration. */
class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unexpected UI error', error.message, info.componentStack);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="mx-auto max-w-md p-8 text-center">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="mt-2 text-sm text-muted-foreground">The page failed to display. Reload to try again.</p>
        <button
          className="mt-4 h-10 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground"
          onClick={() => window.location.reload()}
        >
          Reload
        </button>
      </div>
    );
  }
}

function NotFound() {
  return (
    <div className="py-16 text-center">
      <h2 className="text-xl font-semibold">Page not found</h2>
      <p className="mt-2 text-sm text-muted-foreground">That page does not exist.</p>
      <Link to="/" className="mt-4 inline-block text-primary underline underline-offset-2">
        Back to the dashboard
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SettingsProvider>
        <WeatherProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<AppShell />}>
                <Route index element={<Dashboard />} />
                <Route path="history" element={<History />} />
                <Route path="analytics" element={<Analytics />} />
                <Route path="device" element={<Device />} />
                <Route path="settings" element={<Settings />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </WeatherProvider>
      </SettingsProvider>
    </ErrorBoundary>
  );
}
