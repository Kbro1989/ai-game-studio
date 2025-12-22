/**
 * AI Game Studio - Observability & Monitoring Module
 * Enterprise-grade metrics, circuit breakers, and alerting
 */

// =============================================================================
// TYPES AND INTERFACES
// =============================================================================

interface MetricsConfig {
  enabled: boolean;
  sampleRate: number;
  retentionDays: number;
  thresholds: {
    errorRate: number;
    latencyP95: number;
    latencyP99: number;
    availability: number;
  };
}

interface MetricSample {
  timestamp: string;
  requestId: string;
  endpoint: string;
  method: string;
  statusCode: number;
  responseTime: number;
  error?: string;
  userAgent?: string;
  ip?: string;
  country?: string;
  modelUsed?: string;
  tokensUsed?: number;
}

interface AggregatedMetrics {
  timestamp: string;
  window: number;
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  errorRate: number;
  averageResponseTime: number;
  p50ResponseTime: number;
  p95ResponseTime: number;
  p99ResponseTime: number;
  availability: number;
  requestsPerMinute: number;
  topEndpoints: Array<{ endpoint: string; count: number }>;
  topModels: Array<{ model: string; count: number; tokens: number }>;
  errorBreakdown: Array<{ error: string; count: number }>;
}

interface Alert {
  id: string;
  timestamp: string;
  severity: 'critical' | 'warning' | 'info';
  type: 'error_rate' | 'latency' | 'availability' | 'custom';
  message: string;
  details: Record<string, any>;
  resolved: boolean;
}

interface CircuitBreakerState {
  open: boolean;
  failureCount: number;
  successCount: number;
  lastFailureTime?: number;
  nextRetryTime?: number;
  failureThreshold: number;
  resetTimeout: number;
}

// =============================================================================
// OBSERVABILITY CLASS
// =============================================================================

export class Observability {
  private config: MetricsConfig;
  private metrics: MetricSample[] = [];
  private alerts: Alert[] = [];
  private circuitBreakers: Map<string, CircuitBreakerState> = new Map();
  private kvNamespace?: KVNamespace;

  constructor(config: Partial<MetricsConfig> = {}) {
    this.config = {
      enabled: true,
      sampleRate: 1.0,
      retentionDays: 7,
      thresholds: {
        errorRate: 1.0,
        latencyP95: 500,
        latencyP99: 1000,
        availability: 99.0,
      },
      ...config,
    };
  }

  async initialize(env: Record<string, any>): Promise<void> {
    this.kvNamespace = env.CACHE;
    if (this.kvNamespace) {
      await this.loadMetricsFromKV();
    }
  }

  recordMetric(sample: Omit<MetricSample, 'timestamp' | 'requestId'>): void {
    if (!this.config.enabled || Math.random() > this.config.sampleRate) return;

    const fullSample: MetricSample = {
      ...sample,
      timestamp: new Date().toISOString(),
      requestId: crypto.randomUUID(),
    };

    this.metrics.push(fullSample);
    this.checkImmediateAlerts(fullSample);

    if (this.metrics.length > 10000) {
      this.pruneOldMetrics();
    }
  }

  private checkImmediateAlerts(sample: MetricSample): void {
    if (sample.statusCode >= 500) {
      this.createAlert({
        severity: 'warning',
        type: 'error_rate',
        message: `Server error: ${sample.statusCode}`,
        details: { endpoint: sample.endpoint, statusCode: sample.statusCode },
      });
    }

    if (sample.responseTime > this.config.thresholds.latencyP95) {
      this.createAlert({
        severity: sample.responseTime > this.config.thresholds.latencyP99 ? 'critical' : 'warning',
        type: 'latency',
        message: `High latency: ${sample.responseTime}ms`,
        details: { endpoint: sample.endpoint, responseTime: sample.responseTime },
      });
    }
  }

  private createAlert(alertInfo: Omit<Alert, 'id' | 'timestamp' | 'resolved'>): void {
    const alert: Alert = {
      ...alertInfo,
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      resolved: false,
    };
    this.alerts.push(alert);
    if (alert.severity === 'critical') {
      this.maybeTriggerCircuitBreaker(alert);
    }
  }

  private maybeTriggerCircuitBreaker(alert: Alert): void {
    const endpoint = alert.details.endpoint as string;
    const now = Date.now();

    let state = this.circuitBreakers.get(endpoint) || {
      open: false,
      failureCount: 0,
      successCount: 0,
      failureThreshold: 5,
      resetTimeout: 60000,
    };

    state.failureCount++;
    state.lastFailureTime = now;
    state.successCount = 0;

    if (state.failureCount >= state.failureThreshold && !state.open) {
      state.open = true;
      state.nextRetryTime = now + state.resetTimeout;
      console.warn(`[CIRCUIT BREAKER] Opened for ${endpoint}`);
    }

    this.circuitBreakers.set(endpoint, state);
  }

  isCircuitBreakerOpen(endpoint: string): boolean {
    const state = this.circuitBreakers.get(endpoint);
    if (!state || !state.open) return false;

    const now = Date.now();
    if (state.nextRetryTime && now >= state.nextRetryTime) {
      state.open = false;
      state.failureCount = 0;
      state.successCount = 0;
      this.circuitBreakers.set(endpoint, state);
      return false;
    }
    return true;
  }

  recordSuccess(endpoint: string): void {
    const state = this.circuitBreakers.get(endpoint);
    if (!state) return;
    state.successCount++;
    if (state.successCount >= 3) {
      state.failureCount = Math.max(0, state.failureCount - 1);
    }
    this.circuitBreakers.set(endpoint, state);
  }

  getAggregatedMetrics(windowSeconds: number = 300): AggregatedMetrics {
    const now = new Date();
    const windowStart = new Date(now.getTime() - windowSeconds * 1000);
    const windowSamples = this.metrics.filter(s => new Date(s.timestamp) >= windowStart);

    if (windowSamples.length === 0) {
      return {
        timestamp: now.toISOString(),
        window: windowSeconds,
        totalRequests: 0,
        successfulRequests: 0,
        failedRequests: 0,
        errorRate: 0,
        averageResponseTime: 0,
        p50ResponseTime: 0,
        p95ResponseTime: 0,
        p99ResponseTime: 0,
        availability: 100,
        requestsPerMinute: 0,
        topEndpoints: [],
        topModels: [],
        errorBreakdown: [],
      };
    }

    const totalRequests = windowSamples.length;
    const successfulRequests = windowSamples.filter(s => s.statusCode < 400).length;
    const failedRequests = totalRequests - successfulRequests;
    const errorRate = (failedRequests / totalRequests) * 100;
    const availability = Math.max(0, 100 - errorRate);

    const responseTimes = windowSamples.map(s => s.responseTime).sort((a, b) => a - b);
    const p50 = responseTimes[Math.floor(responseTimes.length * 0.5)] || 0;
    const p95 = responseTimes[Math.floor(responseTimes.length * 0.95)] || 0;
    const p99 = responseTimes[Math.floor(responseTimes.length * 0.99)] || 0;
    const averageResponseTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;
    const requestsPerMinute = (totalRequests / windowSeconds) * 60;

    const endpointCounts = new Map<string, number>();
    windowSamples.forEach(s => {
      endpointCounts.set(s.endpoint, (endpointCounts.get(s.endpoint) || 0) + 1);
    });
    const topEndpoints = Array.from(endpointCounts.entries())
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([endpoint, count]) => ({ endpoint, count }));

    const modelCounts = new Map<string, { count: number; tokens: number }>();
    windowSamples.forEach(s => {
      if (s.modelUsed) {
        const current = modelCounts.get(s.modelUsed) || { count: 0, tokens: 0 };
        current.count++;
        current.tokens += s.tokensUsed || 0;
        modelCounts.set(s.modelUsed, current);
      }
    });
    const topModels = Array.from(modelCounts.entries())
      .sort(([, a], [, b]) => b.count - a.count)
      .slice(0, 5)
      .map(([model, data]) => ({ model, count: data.count, tokens: data.tokens }));

    const errorCounts = new Map<string, number>();
    windowSamples.filter(s => s.statusCode >= 400).forEach(s => {
      const error = s.error || `HTTP ${s.statusCode}`;
      errorCounts.set(error, (errorCounts.get(error) || 0) + 1);
    });
    const errorBreakdown = Array.from(errorCounts.entries())
      .sort(([, a], [, b]) => b - a)
      .map(([error, count]) => ({ error, count }));

    return {
      timestamp: now.toISOString(),
      window: windowSeconds,
      totalRequests,
      successfulRequests,
      failedRequests,
      errorRate,
      averageResponseTime,
      p50ResponseTime: p50,
      p95ResponseTime: p95,
      p99ResponseTime: p99,
      availability,
      requestsPerMinute,
      topEndpoints,
      topModels,
      errorBreakdown,
    };
  }

  getCurrentAlerts(): Alert[] {
    return this.alerts.filter(alert => !alert.resolved);
  }

  resolveAlert(alertId: string): void {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert) alert.resolved = true;
  }

  private async loadMetricsFromKV(): Promise<void> {
    if (!this.kvNamespace) return;
    try {
      const stored = await this.kvNamespace.get('observability_metrics');
      if (stored) {
        const data = JSON.parse(stored);
        this.metrics = data.metrics || [];
        this.alerts = data.alerts || [];
      }
    } catch (e) {
      console.error('[Observability] Failed to load from KV:', e);
    }
  }

  async saveMetricsToKV(): Promise<void> {
    if (!this.kvNamespace) return;
    try {
      await this.kvNamespace.put('observability_metrics', JSON.stringify({
        metrics: this.metrics.slice(-1000),
        alerts: this.alerts.slice(-100),
        lastUpdated: new Date().toISOString(),
      }), { expirationTtl: this.config.retentionDays * 86400 });
    } catch (e) {
      console.error('[Observability] Failed to save to KV:', e);
    }
  }

  private pruneOldMetrics(): void {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - this.config.retentionDays);
    this.metrics = this.metrics.filter(s => new Date(s.timestamp) >= cutoff);
  }

  getHealthStatus(): { status: 'healthy' | 'degraded' | 'unhealthy'; uptime: number; lastCheck: string } {
    const metrics = this.getAggregatedMetrics(60);
    let status: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
    if (metrics.errorRate > this.config.thresholds.errorRate) status = 'unhealthy';
    else if (metrics.p95ResponseTime > this.config.thresholds.latencyP95) status = 'degraded';
    return { status, uptime: metrics.availability, lastCheck: new Date().toISOString() };
  }

  getDashboardData() {
    return {
      health: this.getHealthStatus(),
      metrics: this.getAggregatedMetrics(),
      alerts: this.getCurrentAlerts(),
      circuitBreakers: Array.from(this.circuitBreakers.entries()).map(([endpoint, state]) => ({ endpoint, state })),
    };
  }
}

export default Observability;
