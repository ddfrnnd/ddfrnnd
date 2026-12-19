/// <reference types="astro/client" />

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ success: boolean; meta: { changes: number } }>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

interface CloudflareEnv {
  DB?: D1Database;
  SITE_ORIGIN?: string;
  ADMIN_SECRET?: string;
  RESEND_API_KEY?: string;
  NOTIFY_EMAIL?: string;
  NOTIFY_FROM?: string;
}

interface CloudflareRuntime {
  env: CloudflareEnv;
  ctx?: {
    waitUntil(promise: Promise<unknown>): void;
  };
}

declare namespace App {
  interface Locals {
    runtime?: CloudflareRuntime;
  }
}
