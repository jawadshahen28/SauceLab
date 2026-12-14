export interface HealthResponse {
  status: 'ok';
  service: 'SauceLab API';
}

export interface ApiErrorResponse {
  error: { code: string; message: string; fields?: string[] };
}
