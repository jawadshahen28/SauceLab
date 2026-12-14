import type { RequestHandler } from 'express';
import type { HealthResponse } from '../types/api.js';

export const getHealth: RequestHandler = (_req, res) => {
  const body: HealthResponse = { status: 'ok', service: 'SauceLab API' };
  res.setHeader('Cache-Control', 'no-store');
  res.json(body);
};
