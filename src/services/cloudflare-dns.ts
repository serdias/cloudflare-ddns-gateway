import type { DnsRecord, DynDnsResult } from "../types.js";

const API_BASE = "https://api.cloudflare.com";
const TIMEOUT_MS = 5000;

export interface CloudflareApiResponse<T> {
  success: boolean;
  errors: Array<{ code?: number; message?: string; documentation_url?: string }>;
  messages: Array<{ code?: number; message?: string }>;
  result?: T;
}

export class CloudflareApiError extends Error {
  constructor(
    public status: number,
    public message: string,
    public code?: number,
  ) {
    super(message);
    this.name = "CloudflareApiError";
  }
}

export interface CloudflareDnsClient {
  getRecord(zoneId: string, recordId: string): Promise<DnsRecord>;
  updateRecord(zoneId: string, recordId: string, content: string): Promise<DnsRecord>;
}

export class CloudflareDnsClient implements CloudflareDnsClient {
  constructor(
    private apiToken: string,
    private baseUrl: string = API_BASE,
  ) {}

  private async request<T>(
    url: string,
    init?: RequestInit,
  ): Promise<{ status: number; body: CloudflareApiResponse<T> }> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiToken}`,
      Accept: "application/json",
      ...(init?.headers ?? {}),
    };
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, { ...init, headers, signal: controller.signal });
      let body: CloudflareApiResponse<T>;
      try {
        body = (await res.json()) as CloudflareApiResponse<T>;
      } catch {
        throw new CloudflareApiError(res.status, "Malformed Cloudflare API response", undefined);
      }
      return { status: res.status, body };
    } finally {
      clearTimeout(timeout);
    }
  }

  async getRecord(zoneId: string, recordId: string): Promise<DnsRecord> {
    const { status, body } = await this.request<DnsRecord>(
      `${this.baseUrl}/client/v4/zones/${zoneId}/dns_records/${recordId}`,
    );
    if (!body.success) {
      const error = body.errors?.[0];
      throw new CloudflareApiError(status, error?.message ?? "DNS record lookup failed", error?.code);
    }
    if (!body.result) {
      throw new CloudflareApiError(status, "Empty DNS record result", undefined);
    }
    return body.result;
  }

  async updateRecord(zoneId: string, recordId: string, content: string): Promise<DnsRecord> {
    const { status, body } = await this.request<DnsRecord>(
      `${this.baseUrl}/client/v4/zones/${zoneId}/dns_records/${recordId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      },
    );
    if (!body.success) {
      const error = body.errors?.[0];
      throw new CloudflareApiError(status, error?.message ?? "DNS record update failed", error?.code);
    }
    if (!body.result) {
      throw new CloudflareApiError(status, "Empty DNS record update result", undefined);
    }
    return body.result;
  }
}

/**
 * Map a Cloudflare API error to a DynDNS-compatible result.
 *
 *   - 429 / 5xx          -> service_failure (911, temporary)
 *   - 401 / 403 / 404 /  -> dnserr (permanent DNS provider failure)
 *   - network / timeout  -> service_failure (911, temporary)
 */
export function mapApiErrorToResult(error: unknown): DynDnsResult {
  if (error instanceof CloudflareApiError) {
    const status = error.status;
    if (status === 429 || status >= 500) return { kind: "service_failure" };
    return { kind: "dnserr" };
  }
  return { kind: "service_failure" };
}
