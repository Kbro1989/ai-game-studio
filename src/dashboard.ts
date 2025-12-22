/**
 * AI Game Studio - DevOps Dashboard HTML
 * Embedded for serving from the worker
 */

export const DASHBOARD_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🎮 AI Game Studio - DevOps Command Center</title>
    <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" rel="stylesheet">
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
    <script src="https://cdn.plot.ly/plotly-latest.min.js"></script>
    <style>
        :root {
            --primary-bg: #0a0a0a;
            --secondary-bg: #1a1a1a;
            --card-bg: #252525;
            --accent-bg: #2a2a2a;
            --border-color: #333;
            --text-primary: #ffffff;
            --text-secondary: #b0b0b0;
            --text-muted: #666;
            --accent-blue: #4a9eff;
            --accent-green: #4ade80;
            --accent-yellow: #fbbf24;
            --accent-red: #f87171;
            --accent-purple: #a78bfa;
            --success: #10b981;
            --warning: #f59e0b;
            --danger: #ef4444;
            --font-family: 'Inter', sans-serif;
            --border-radius: 12px;
            --card-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
        }
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: var(--font-family);
            background: var(--primary-bg);
            color: var(--text-primary);
            line-height: 1.6;
            min-height: 100vh;
        }
        body::before {
            content: '';
            position: fixed;
            top: 0; left: 0; width: 100%; height: 100%;
            background-image:
                radial-gradient(circle at 25% 25%, rgba(74, 158, 255, 0.1) 0%, transparent 50%),
                radial-gradient(circle at 75% 75%, rgba(168, 139, 250, 0.1) 0%, transparent 50%);
            pointer-events: none;
            z-index: -1;
        }
        .header {
            background: var(--secondary-bg);
            border-bottom: 1px solid var(--border-color);
            padding: 1rem 2rem;
            position: sticky;
            top: 0;
            z-index: 100;
            backdrop-filter: blur(10px);
        }
        .header-content {
            display: flex;
            justify-content: space-between;
            align-items: center;
            max-width: 1400px;
            margin: 0 auto;
        }
        .logo {
            display: flex;
            align-items: center;
            gap: 0.75rem;
            font-size: 1.5rem;
            font-weight: 800;
            color: var(--accent-blue);
        }
        .status-indicator {
            display: flex;
            align-items: center;
            gap: 0.5rem;
            padding: 0.5rem 1rem;
            border-radius: 20px;
            font-size: 0.875rem;
            font-weight: 500;
        }
        .status-indicator.online {
            background: rgba(16, 185, 129, 0.2);
            color: var(--success);
            border: 1px solid rgba(16, 185, 129, 0.3);
        }
        .container {
            max-width: 1400px;
            margin: 0 auto;
            padding: 2rem;
        }
        .metrics-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
            gap: 1.5rem;
            margin-bottom: 2rem;
        }
        .metric-card {
            background: var(--card-bg);
            border-radius: var(--border-radius);
            border: 1px solid var(--border-color);
            padding: 1.5rem;
            position: relative;
            overflow: hidden;
            transition: transform 0.3s, box-shadow 0.3s;
        }
        .metric-card::before {
            content: '';
            position: absolute;
            top: 0; left: 0; right: 0;
            height: 3px;
            background: linear-gradient(90deg, var(--accent-blue), var(--accent-purple));
        }
        .metric-card:hover {
            transform: translateY(-2px);
            box-shadow: var(--card-shadow);
        }
        .metric-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 1rem;
        }
        .metric-title {
            font-size: 0.875rem;
            font-weight: 600;
            color: var(--text-secondary);
            text-transform: uppercase;
            letter-spacing: 0.05em;
        }
        .metric-value {
            font-size: 2.5rem;
            font-weight: 800;
            margin-bottom: 0.5rem;
        }
        .metric-value.success { color: var(--success); }
        .metric-value.warning { color: var(--warning); }
        .metric-value.danger { color: var(--danger); }
        .metric-value.info { color: var(--accent-blue); }
        .metric-change {
            font-size: 0.875rem;
            font-weight: 500;
        }
        .metric-change.positive { color: var(--success); }
        .metric-change.negative { color: var(--danger); }
        .chart-container {
            background: var(--card-bg);
            border-radius: var(--border-radius);
            border: 1px solid var(--border-color);
            padding: 1.5rem;
            height: 400px;
            margin-bottom: 2rem;
        }
        .chart-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 1rem;
        }
        .chart-title {
            font-size: 1.125rem;
            font-weight: 600;
        }
        .models-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
            gap: 1rem;
        }
        .model-card {
            background: var(--accent-bg);
            border-radius: 8px;
            padding: 1rem;
            border: 1px solid var(--border-color);
            cursor: pointer;
            transition: all 0.2s;
        }
        .model-card:hover {
            border-color: var(--accent-blue);
            background: var(--card-bg);
        }
        .model-name {
            font-weight: 600;
            margin-bottom: 0.25rem;
        }
        .model-group {
            font-size: 0.75rem;
            color: var(--text-muted);
        }
        .btn {
            padding: 0.75rem 1.5rem;
            border-radius: 8px;
            border: none;
            cursor: pointer;
            font-weight: 600;
            transition: all 0.2s;
            display: inline-flex;
            align-items: center;
            gap: 0.5rem;
        }
        .btn-primary {
            background: var(--accent-blue);
            color: white;
        }
        .btn-primary:hover {
            background: #3a8eef;
            transform: translateY(-1px);
        }
        .section-title {
            font-size: 1.25rem;
            font-weight: 700;
            margin-bottom: 1.5rem;
            display: flex;
            align-items: center;
            gap: 0.5rem;
        }
        .loading {
            display: flex;
            align-items: center;
            justify-content: center;
            height: 100%;
            color: var(--text-muted);
        }
        @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.5; }
        }
        .pulse { animation: pulse 2s infinite; }
    </style>
</head>
<body>
    <header class="header">
        <div class="header-content">
            <div class="logo">
                <i class="fas fa-gamepad"></i>
                <span>AI Game Studio</span>
            </div>
            <div class="status-indicator online" id="globalStatus">
                <i class="fas fa-circle pulse"></i>
                <span id="statusText">Connecting...</span>
            </div>
        </div>
    </header>

    <div class="container">
        <div class="metrics-grid" id="metricsGrid">
            <div class="metric-card">
                <div class="metric-header">
                    <div class="metric-title">Requests/min</div>
                    <i class="fas fa-chart-line" style="opacity:0.7"></i>
                </div>
                <div class="metric-value info" id="requestsPerMin">--</div>
                <div class="metric-change positive" id="requestsChange">Loading...</div>
            </div>
            <div class="metric-card">
                <div class="metric-header">
                    <div class="metric-title">Error Rate</div>
                    <i class="fas fa-exclamation-triangle" style="opacity:0.7"></i>
                </div>
                <div class="metric-value success" id="errorRate">--%</div>
                <div class="metric-change positive" id="errorChange">Target: <0.1%</div>
            </div>
            <div class="metric-card">
                <div class="metric-header">
                    <div class="metric-title">P95 Latency</div>
                    <i class="fas fa-clock" style="opacity:0.7"></i>
                </div>
                <div class="metric-value success" id="p95Latency">--ms</div>
                <div class="metric-change" id="latencyChange">Target: <500ms</div>
            </div>
            <div class="metric-card">
                <div class="metric-header">
                    <div class="metric-title">Uptime</div>
                    <i class="fas fa-check-circle" style="opacity:0.7"></i>
                </div>
                <div class="metric-value success" id="uptime">--%</div>
                <div class="metric-change positive">Target: 99.9%</div>
            </div>
            <div class="metric-card">
                <div class="metric-header">
                    <div class="metric-title">AI Models</div>
                    <i class="fas fa-brain" style="opacity:0.7"></i>
                </div>
                <div class="metric-value info" id="modelCount">--</div>
                <div class="metric-change positive">Available</div>
            </div>
            <div class="metric-card">
                <div class="metric-header">
                    <div class="metric-title">Health Status</div>
                    <i class="fas fa-heartbeat" style="opacity:0.7"></i>
                </div>
                <div class="metric-value success" id="healthStatus">--</div>
                <div class="metric-change" id="lastCheck">--</div>
            </div>
        </div>

        <div class="chart-container">
            <div class="chart-header">
                <div class="chart-title"><i class="fas fa-chart-area"></i> Request Volume</div>
                <button class="btn btn-primary" onclick="refreshData()">
                    <i class="fas fa-sync-alt"></i> Refresh
                </button>
            </div>
            <div id="requestsChart" style="height:300px;">
                <div class="loading">Loading chart data...</div>
            </div>
        </div>

        <h2 class="section-title"><i class="fas fa-robot"></i> Available Models</h2>
        <div class="models-grid" id="modelsGrid">
            <div class="loading">Loading models...</div>
        </div>
    </div>

    <script>
        const API_BASE = window.location.origin;
        let metricsHistory = [];

        async function fetchHealth() {
            try {
                const res = await fetch(API_BASE + '/api/health');
                const data = await res.json();

                document.getElementById('statusText').textContent = data.status === 'healthy' ? 'All Systems Operational' : data.status;
                document.getElementById('requestsPerMin').textContent = Math.round(data.requestsPerMinute || 0).toLocaleString();
                document.getElementById('errorRate').textContent = (data.errorRate || 0).toFixed(2) + '%';
                document.getElementById('p95Latency').textContent = Math.round(data.p95Latency || 0) + 'ms';
                document.getElementById('uptime').textContent = (data.uptime || 100).toFixed(2) + '%';
                document.getElementById('modelCount').textContent = data.models || 85;
                document.getElementById('healthStatus').textContent = (data.status || 'unknown').toUpperCase();
                document.getElementById('lastCheck').textContent = 'Last: ' + new Date().toLocaleTimeString();

                // Update error rate color
                const errorEl = document.getElementById('errorRate');
                errorEl.className = 'metric-value ' + (data.errorRate > 1 ? 'danger' : data.errorRate > 0.1 ? 'warning' : 'success');

                // Update latency color
                const latencyEl = document.getElementById('p95Latency');
                latencyEl.className = 'metric-value ' + (data.p95Latency > 1000 ? 'danger' : data.p95Latency > 500 ? 'warning' : 'success');

                metricsHistory.push({ time: Date.now(), rpm: data.requestsPerMinute || 0 });
                if (metricsHistory.length > 60) metricsHistory.shift();
                renderChart();

            } catch (e) {
                document.getElementById('statusText').textContent = 'Connection Error';
                console.error('Health check failed:', e);
            }
        }

        async function fetchModels() {
            try {
                const res = await fetch(API_BASE + '/api/models');
                const data = await res.json();
                const grid = document.getElementById('modelsGrid');

                if (data.groups && data.groups.length) {
                    grid.innerHTML = data.groups.map(group =>
                        '<div style="grid-column: 1/-1; margin-top:1rem;"><h3 style="color:var(--accent-blue);margin-bottom:0.5rem;">' + group.name + '</h3></div>' +
                        group.models.map(m => '<div class="model-card"><div class="model-name">' + m + '</div><div class="model-group">' + group.name + '</div></div>').join('')
                    ).join('');
                } else {
                    grid.innerHTML = '<div class="loading">No models found</div>';
                }
            } catch (e) {
                console.error('Models fetch failed:', e);
            }
        }

        function renderChart() {
            const chartEl = document.getElementById('requestsChart');
            if (!metricsHistory.length) return;

            const trace = {
                x: metricsHistory.map(m => new Date(m.time)),
                y: metricsHistory.map(m => m.rpm),
                type: 'scatter',
                mode: 'lines+markers',
                fill: 'tozeroy',
                line: { color: '#4a9eff', width: 2 },
                marker: { size: 4 },
            };

            Plotly.newPlot(chartEl, [trace], {
                paper_bgcolor: 'transparent',
                plot_bgcolor: 'transparent',
                font: { color: '#b0b0b0' },
                margin: { t: 20, r: 20, b: 40, l: 60 },
                xaxis: { gridcolor: '#333', tickformat: '%H:%M:%S' },
                yaxis: { gridcolor: '#333', title: 'Requests/min' },
            }, { responsive: true });
        }

        function refreshData() {
            fetchHealth();
            fetchModels();
        }

        // Initial load
        refreshData();

        // Auto-refresh every 10 seconds
        setInterval(fetchHealth, 10000);
    </script>
</body>
</html>`;
