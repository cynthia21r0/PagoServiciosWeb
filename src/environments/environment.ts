export const environment = {
  production: false,
  appEnv: 'development',
  apiBaseUrl: 'http://localhost:8081',
  postalCodeApiUrl: 'https://sepomex.kurenn.dev/api/v1/zip_codes',
  postalCodeFallbackApiUrl: 'https://api.zippopotam.us/mx',
  httpTimeoutMs: 25000,
  catalogCacheTtlMs: 10 * 60 * 1000,
  minOpenAmount: 1.0,
  maxOpenAmount: 10000.0,
  otpCooldownSeconds: 60,
};
