/**
 * Backend addresses. In development the Android emulator reaches the host machine at 10.0.2.2;
 * release builds will read the India-region URLs from build configuration (tracked follow-up F-07).
 */
export interface Endpoints {
  readonly apiBaseUrl: string;
  readonly realtimeUrl: string;
}

export const DEV_ENDPOINTS: Endpoints = {
  apiBaseUrl: 'http://10.0.2.2:8080',
  realtimeUrl: 'ws://10.0.2.2:8085/ws/v1',
};

export const endpoints: Endpoints = DEV_ENDPOINTS;
