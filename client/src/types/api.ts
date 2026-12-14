export interface HealthResponse {
  status: 'ok';
  service: 'SauceLab API';
}

export type ConnectionStatus = 'checking' | 'connected' | 'unavailable';
