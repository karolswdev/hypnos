import type { IncomingMessage as Request, ServerResponse as Response } from 'node:http';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { workflowEvents } from '../workflow-events.js';
import type { WorkflowState, AgentMemory } from '../types.js';
import { MemoryAdapter } from '../../fs/memory-adapter.js';
import { MemoryStore } from '../../../agents/index.js';

/**
 * Handle API requests for workflow and agent data
 */
export class ApiHandler {
  private cwd: string;
  private memoryStore: MemoryStore;

  constructor(cwd: string) {
    this.cwd = cwd;
    const memoryDir = path.resolve(cwd, '.codemachine', 'memory');
    const adapter = new MemoryAdapter(memoryDir);
    this.memoryStore = new MemoryStore(adapter);
  }

  /**
   * Handle workflow state requests
   */
  async handleWorkflowState(req: Request, res: Response): Promise<void> {
    try {
      const currentWorkflow = workflowEvents.getCurrentWorkflow();

      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      });

      res.end(JSON.stringify({
        success: true,
        data: currentWorkflow,
      }));
    } catch (error) {
      this.sendError(res, 500, 'Failed to get workflow state', error);
    }
  }

  /**
   * Handle agent memory requests
   */
  async handleAgentMemory(req: Request, res: Response): Promise<void> {
    try {
      const url = new URL(req.url || '', `http://${req.headers.host}`);
      const agentId = url.searchParams.get('agentId');

      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      });

      if (agentId) {
        // Get specific agent memory
        const memory = await this.memoryStore.latest(agentId);
        res.end(JSON.stringify({
          success: true,
          data: memory ? {
            agentId,
            content: memory.content,
            timestamp: memory.timestamp,
            size: memory.content.length,
          } : null,
        }));
      } else {
        // Get all agent memories
        const memoryDir = path.resolve(this.cwd, '.codemachine', 'memory');
        const memories: AgentMemory[] = [];

        if (existsSync(memoryDir)) {
          const files = readdirSync(memoryDir);
          for (const file of files) {
            if (file.endsWith('.json')) {
              try {
                const agentId = path.basename(file, '.json');
                const memory = await this.memoryStore.latest(agentId);
                if (memory) {
                  memories.push({
                    agentId,
                    content: memory.content,
                    timestamp: memory.timestamp,
                    size: memory.content.length,
                  });
                }
              } catch (error) {
                console.error(`Failed to read memory for ${file}:`, error);
              }
            }
          }
        }

        res.end(JSON.stringify({
          success: true,
          data: memories.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()),
        }));
      }
    } catch (error) {
      this.sendError(res, 500, 'Failed to get agent memory', error);
    }
  }

  /**
   * Handle workflow history requests
   */
  async handleWorkflowHistory(req: Request, res: Response): Promise<void> {
    try {
      const history = await this.getWorkflowHistory();

      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      });

      res.end(JSON.stringify({
        success: true,
        data: history,
      }));
    } catch (error) {
      this.sendError(res, 500, 'Failed to get workflow history', error);
    }
  }

  /**
   * Handle telemetry data requests
   */
  async handleTelemetry(req: Request, res: Response): Promise<void> {
    try {
      const telemetry = await this.getTelemetryData();

      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      });

      res.end(JSON.stringify({
        success: true,
        data: telemetry,
      }));
    } catch (error) {
      this.sendError(res, 500, 'Failed to get telemetry data', error);
    }
  }

  /**
   * Handle CORS preflight requests
   */
  handleOptions(req: Request, res: Response): void {
    res.writeHead(200, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    });
    res.end();
  }

  /**
   * Serve static files (for the web UI)
   */
  handleStatic(req: Request, res: Response, staticDir: string): void {
    try {
      let filePath = req.url || '/';
      if (filePath === '/') {
        filePath = '/index.html';
      }

      const fullPath = path.join(staticDir, filePath);

      if (!existsSync(fullPath)) {
        this.sendError(res, 404, 'File not found');
        return;
      }

      const stat = statSync(fullPath);
      if (stat.isDirectory()) {
        this.sendError(res, 404, 'File not found');
        return;
      }

      const ext = path.extname(filePath);
      const contentType = this.getContentType(ext);

      const content = readFileSync(fullPath);

      res.writeHead(200, {
        'Content-Type': contentType,
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-cache',
      });

      res.end(content);
    } catch (error) {
      this.sendError(res, 500, 'Failed to serve static file', error);
    }
  }

  private async getWorkflowHistory(): Promise<any[]> {
    // This would typically read from a workflow history file
    // For now, return empty array as placeholder
    return [];
  }

  private async getTelemetryData(): Promise<any[]> {
    const telemetryFile = path.join(this.cwd, '.codemachine', 'telemetry.jsonl');
    const telemetry: any[] = [];

    if (existsSync(telemetryFile)) {
      try {
        const content = readFileSync(telemetryFile, 'utf8');
        const lines = content.trim().split('\n');

        for (const line of lines) {
          if (line.trim()) {
            try {
              telemetry.push(JSON.parse(line));
            } catch (error) {
              console.error('Failed to parse telemetry line:', error);
            }
          }
        }
      } catch (error) {
        console.error('Failed to read telemetry file:', error);
      }
    }

    return telemetry.reverse(); // Most recent first
  }

  private getContentType(ext: string): string {
    const contentTypes: Record<string, string> = {
      '.html': 'text/html',
      '.css': 'text/css',
      '.js': 'application/javascript',
      '.json': 'application/json',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.gif': 'image/gif',
      '.svg': 'image/svg+xml',
      '.ico': 'image/x-icon',
    };

    return contentTypes[ext] || 'application/octet-stream';
  }

  private sendError(res: Response, statusCode: number, message: string, error?: any): void {
    console.error(`API Error ${statusCode}: ${message}`, error);

    res.writeHead(statusCode, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    });

    res.end(JSON.stringify({
      success: false,
      error: message,
      details: error?.message || error,
    }));
  }
}