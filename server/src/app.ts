import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { isTrustedClientOrigin } from './config/origin.js';
import { errorHandler, HttpError, notFound } from './middleware/errors.js';
import { apiRouter } from './routes/index.js';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { extname, join } from 'node:path';
import { env } from './config/env.js';

export const app = express();
app.disable('x-powered-by');
app.use(helmet({contentSecurityPolicy:{directives:{
  imgSrc:["'self'",'data:','blob:','https://tile.openstreetmap.org','https://i.ytimg.com',...(process.env.VITE_STORE_TILE_URL?[new URL(process.env.VITE_STORE_TILE_URL).origin]:[])],
  frameSrc:['https://www.youtube-nocookie.com'],mediaSrc:["'self'",'blob:'],connectSrc:["'self'"]
}}}));
app.use(cors({
  origin(origin, callback) {
    if (!origin || isTrustedClientOrigin(origin)) callback(null, true);
    else callback(new HttpError(403, 'ORIGIN_NOT_ALLOWED', 'Origin not allowed'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  credentials: true,
  allowedHeaders: ['Content-Type', 'X-CSRF-Token']
}));
app.use('/api', rateLimit({
  windowMs: 60_000,
  limit: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many requests. Try again later.' } }
}));
app.use(express.json({ limit: '100kb' }));
app.use('/api', apiRouter);
// A single origin preserves the existing relative API URLs, cookies and CSRF.
// Development still uses Vite and its unchanged API proxy.
const clientDirectory=fileURLToPath(new URL('../../client/dist/',import.meta.url));
if(env.NODE_ENV==='production'&&existsSync(join(clientDirectory,'index.html'))){
  app.use(express.static(clientDirectory,{index:false,maxAge:'1h',dotfiles:'deny'}));
  app.get('/{*spa}',(req,res,next)=>{
    if(req.path==='/api'||req.path.startsWith('/api/')||extname(req.path)||req.path.split('/').some(part=>part.startsWith('.')))return next();
    res.set('Cache-Control','no-store').sendFile(join(clientDirectory,'index.html'));
  });
}
app.use(notFound);
app.use(errorHandler);
