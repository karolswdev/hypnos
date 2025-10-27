import { createServer as createHttpServer, type Server } from 'node:http';
import { WebSocketHandler } from './handlers/websocket.js';
import { ApiHandler } from './handlers/api.js';
import type { WebServerConfig } from './types.js';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface WebServerOptions extends WebServerConfig {
  cwd: string;
}

/**
 * Real-time web server for workflow visualization
 */
export class WebServer {
  private server: Server | null = null;
  private wsHandler: WebSocketHandler | null = null;
  private apiHandler: ApiHandler | null = null;
  private config: WebServerConfig;

  constructor(options: WebServerOptions) {
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);

    // Validate required options
    if (!options.cwd) {
      throw new Error('WebServerOptions.cwd is required');
    }

    this.config = {
      port: options.port || 3000,
      host: options.host || 'localhost',
      enableCors: options.enableCors ?? true,
      autoOpen: options.autoOpen ?? false,
      staticDir: options.staticDir || path.join(__dirname, 'ui'),
      cwd: options.cwd,
    };
  }

  /**
   * Start the web server
   */
  async start(): Promise<void> {
    if (this.server) {
      throw new Error('Web server is already running');
    }

    this.server = createHttpServer((req, res) => {
      this.handleRequest(req, res);
    });

    // Initialize handlers
    this.apiHandler = new ApiHandler(this.config.cwd);

    // Start the server
    return new Promise((resolve, reject) => {
      if (!this.server) {
        reject(new Error('Server was not initialized'));
        return;
      }

      this.server.listen(this.config.port, this.config.host, () => {
        console.log(`📊 CodeMachine web server running at http://${this.config.host}:${this.config.port}`);

        // Initialize WebSocket handler after server starts
        this.wsHandler = new WebSocketHandler({ server: this.server });

        // Auto-open browser if requested
        if (this.config.autoOpen) {
          this.openBrowser().catch(console.error);
        }

        resolve();
      });

      this.server.on('error', (error) => {
        reject(error);
      });
    });
  }

  /**
   * Stop the web server
   */
  async stop(): Promise<void> {
    if (!this.server) {
      return;
    }

    // Close WebSocket connections
    if (this.wsHandler) {
      this.wsHandler.close();
      this.wsHandler = null;
    }

    // Close HTTP server
    return new Promise((resolve) => {
      this.server!.close(() => {
        console.log('Web server stopped');
        this.server = null;
        resolve();
      });
    });
  }

  /**
   * Check if the server is running
   */
  isRunning(): boolean {
    return this.server !== null && this.server.listening;
  }

  /**
   * Get the number of connected WebSocket clients
   */
  getClientCount(): number {
    return this.wsHandler?.getClientCount() || 0;
  }

  private handleRequest(req: any, res: any): void {
    const url = req.url || '';
    const method = req.method || 'GET';

    // Enable CORS
    if (this.config.enableCors) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    }

    // Handle preflight requests
    if (method === 'OPTIONS') {
      res.writeHead(200);
      res.end();
      return;
    }

    // Parse URL
    let parsedUrl;
    try {
      parsedUrl = new URL(url, `http://${this.config.host}:${this.config.port}`);
    } catch {
      res.writeHead(400);
      res.end('Invalid URL');
      return;
    }

    const pathname = parsedUrl.pathname;

    // Route handling
    try {
      if (pathname === '/api/workflow/state') {
        if (method !== 'GET') {
          res.writeHead(405);
          res.end('Method not allowed');
          return;
        }
        this.apiHandler!.handleWorkflowState(req, res);
      } else if (pathname === '/api/agents/memory') {
        if (method !== 'GET') {
          res.writeHead(405);
          res.end('Method not allowed');
          return;
        }
        this.apiHandler!.handleAgentMemory(req, res);
      } else if (pathname === '/api/workflows/history') {
        if (method !== 'GET') {
          res.writeHead(405);
          res.end('Method not allowed');
          return;
        }
        this.apiHandler!.handleWorkflowHistory(req, res);
      } else if (pathname === '/api/telemetry') {
        if (method !== 'GET') {
          res.writeHead(405);
          res.end('Method not allowed');
          return;
        }
        this.apiHandler!.handleTelemetry(req, res);
      } else if (pathname.startsWith('/api/')) {
        res.writeHead(404);
        res.end('API endpoint not found');
      } else if (this.config.staticDir) {
        // Serve static files
        this.apiHandler!.handleStatic(req, res, this.config.staticDir!);
      } else {
        // No static files configured, return 404
        res.writeHead(404);
        res.end('Web UI not enabled - no static directory configured');
      }
    } catch (error) {
      console.error('Request handling error:', error);
      res.writeHead(500);
      res.end('Internal server error');
    }
  }

  private async openBrowser(): Promise<void> {
    const url = `http://${this.config.host}:${this.config.port}`;
    console.log(`🌐 Opening browser at ${url}`);

    try {
      const { default: open } = await import('open');
      await open(url);
    } catch (error) {
      console.log(`Could not open browser automatically. Please navigate to: ${url}`);
    }
  }
}