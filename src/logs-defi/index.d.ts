import type { ComponentType, ReactNode } from "react";

export interface LogsHomeProps {
  apiBase?: string;
  adminHref?: string;
  homeHref?: string;
  title?: ReactNode;
}

export interface LogsAdminProps {
  apiBase?: string;
  homeHref?: string;
  title?: ReactNode;
}

export interface LogsErrorBoundaryProps {
  name?: string;
  apiBase?: string;
  children?: ReactNode;
}

export interface LogsDefiProviderProps {
  apiBase?: string;
  adminHref?: string;
  homeHref?: string;
  installHandlers?: boolean;
  children?: ReactNode;
}

export interface InstallLogHandlersOptions {
  apiBase?: string;
}

export const VERSION: string;
export const LogsHome: ComponentType<LogsHomeProps>;
export const LogsAdmin: ComponentType<LogsAdminProps>;
export const LogsErrorBoundary: ComponentType<LogsErrorBoundaryProps>;
export const LogsDefiProvider: ComponentType<LogsDefiProviderProps>;
export function installLogHandlers(options?: InstallLogHandlersOptions): void;
export function log(
  level: string,
  component: string,
  message: unknown,
  extra?: Record<string, unknown>
): Record<string, unknown>;
