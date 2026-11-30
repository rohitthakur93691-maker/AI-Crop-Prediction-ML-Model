export const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'AI Crop Advisor API',
    version: '1.0.0',
    description:
      'Pure Node.js ML-powered crop recommendation, explainability, profit/risk estimation, fertilizer planning, crop rotation, weather integration, and PDF reporting API for Indian farmers.',
  },
  servers: [{ url: '/api', description: 'API Base Path' }],
  paths: {
    '/health': {
      get: {
        summary: 'Health check',
        responses: {
          200: { description: 'Server is healthy' },
        },
      },
    },
    '/predict': {
      post: {
        summary: 'Recommend crops and generate full agronomic advisory',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['N', 'P', 'K', 'temperature', 'humidity', 'ph', 'rainfall'],
                properties: {
                  N: { type: 'number', example: 85 },
                  P: { type: 'number', example: 48 },
                  K: { type: 'number', example: 40 },
                  temperature: { type: 'number', example: 24.5 },
                  humidity: { type: 'number', example: 82 },
                  ph: { type: 'number', example: 6.5 },
                  rainfall: { type: 'number', example: 225 },
                  location: { type: 'string', example: 'Cuttack, Odisha' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Full crop recommendation advisory' },
          400: { description: 'Validation error' },
        },
      },
    },
    '/crops': {
      get: {
        summary: 'List all 22 crops with agronomic & approximate economic metadata',
        responses: { 200: { description: 'Crop metadata map' } },
      },
    },
    '/weather': {
      get: {
        summary: 'Fetch weather & seasonal rainfall estimate from Open-Meteo',
        parameters: [
          { name: 'city', in: 'query', schema: { type: 'string' }, example: 'Ludhiana' },
          { name: 'lat', in: 'query', schema: { type: 'number' } },
          { name: 'lon', in: 'query', schema: { type: 'number' } },
        ],
        responses: { 200: { description: 'Weather data' } },
      },
    },
    '/analytics': {
      get: {
        summary: 'ML model comparison metrics, feature importance, and prediction analytics',
        responses: { 200: { description: 'Analytics payload' } },
      },
    },
    '/history': {
      get: {
        summary: 'Get recent prediction history from SQLite',
        responses: { 200: { description: 'Array of past predictions' } },
      },
    },
    '/history/{id}': {
      get: {
        summary: 'Get full advisory by history ID',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Saved advisory' }, 404: { description: 'Not found' } },
      },
      delete: {
        summary: 'Delete prediction from history',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Deleted' }, 404: { description: 'Not found' } },
      },
    },
    '/report/pdf': {
      post: {
        summary: 'Generate downloadable PDF advisory report',
        responses: {
          200: {
            description: 'PDF binary stream',
            content: { 'application/pdf': {} },
          },
        },
      },
    },
  },
};
