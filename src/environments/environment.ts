export const environment = {
  production: false,
  appEnv: 'development',
  // apiBaseUrl: 'http://localhost:8081',
  apiBaseUrl: 'https://gestopago-api-wp1y.onrender.com',
  postaliaApiUrl: 'https://postalia.com.mx/api/codigos-postales',
  postaliaApiKey: '230|bTtmlBGQrmaHUo2kvlsinwDzt7ChFRFwHHuWes8Lc984830e',
  httpTimeoutMs: 45000,
  catalogCacheTtlMs: 10 * 60 * 1000,
  minOpenAmount: 1.0,
  maxOpenAmount: 10000.0,
  otpCooldownSeconds: 60,
};
