export interface ApiClientConfig {
  baseUrl: string;
  token?: string | null;
}

export class ApiClient {
  private baseUrl: string;

  constructor(private readonly config: ApiClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '');
  }

  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const url = new URL(path, this.baseUrl).toString();
    const headers = new Headers(init.headers);
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (this.config.token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${this.config.token}`);
    }

    const response = await fetch(url, { ...init, headers });
    const text = await response.text();

    let payload: unknown = {};
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = text;
      }
    }

    if (!response.ok) {
      const message =
        payload && typeof payload === 'object' && 'message' in payload
          ? String((payload as Record<string, unknown>).message)
          : response.statusText;
      const error = new Error(message);
      (error as any).status = response.status;
      (error as any).payload = payload;
      throw error;
    }

    return payload as T;
  }
}
