import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import { analyzeWithGemini } from './gemini.js';
import {
  isKnownFake,
  saveFakeLink,
  listFakeLinks,
  normalizeUrl,
  extractDomain,
} from './db.js';
import { apiLimiter, blockBotsAndNonBrowser, requestLogger } from './middleware.js';

dotenv.config();
