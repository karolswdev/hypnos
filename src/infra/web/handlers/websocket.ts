import { WebSocketServer, WebSocket } from 'ws';
import type { IncomingMessage } from 'node:http';
import { workflowEvents } from '../workflow-events.js';
import type { WebSocketMessage, WebServerEvent } from '../types.js';
import { EventEmitter } from 'node:events';

export interface WebSocketHandlerOptions {
  server: any;
  path?: string;
}

/**
 * Handles WebSocket connections and real-time event broadcasting
 */
export class WebSocketHandler extends EventEmitter {
  private wss: WebSocketServer;
  private clients: Set<WebSocket> = new Set();

  constructor(options: WebSocketHandlerOptions) {
    super();
    this.wss = new WebSocketServer({
      server: options.server,
      path: options.path || '/ws',
    });

    this.setupEventHandling();
    this.setupConnectionHandling();
  }

  private setupConnectionHandling(): void {
    this.wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
      console.log(`WebSocket client connected from ${req.socket.remoteAddress}`);
      this.clients.add(ws);

      // Send current workflow state immediately
      const currentWorkflow = workflowEvents.getCurrentWorkflow();
      if (currentWorkflow) {
        this.sendToClient(ws, {
          type: 'workflow_state',
          payload: currentWorkflow,
          timestamp: new Date().toISOString(),
        });
      }

      // Handle client messages
      ws.on('message', (data: Buffer) => {
        try {
          const message = JSON.parse(data.toString()) as WebSocketMessage;
          this.handleClientMessage(ws, message);
        } catch (error) {
          console.error('Invalid WebSocket message:', error);
          this.sendToClient(ws, {
            type: 'error',
            payload: { message: 'Invalid message format' },
            timestamp: new Date().toISOString(),
          });
        }
      });

      // Handle client disconnection
      ws.on('close', () => {
        console.log('WebSocket client disconnected');
        this.clients.delete(ws);
      });

      // Handle errors
      ws.on('error', (error) => {
        console.error('WebSocket error:', error);
        this.clients.delete(ws);
      });

      // Send welcome message
      this.sendToClient(ws, {
        type: 'connected',
        payload: { message: 'Connected to CodeMachine real-time workflow server' },
        timestamp: new Date().toISOString(),
      });
    });
  }

  private setupEventHandling(): void {
    // Listen to all workflow events and broadcast them
    const eventTypes = [
      'workflow_started',
      'workflow_completed',
      'workflow_failed',
      'step_started',
      'step_completed',
      'step_failed',
      'step_output',
      'agent_memory_updated',
    ];

    for (const eventType of eventTypes) {
      workflowEvents.on(eventType, (event: WebServerEvent) => {
        this.broadcast({
          type: 'workflow_event',
          payload: event,
          timestamp: new Date().toISOString(),
        });
      });
    }
  }

  private handleClientMessage(ws: WebSocket, message: WebSocketMessage): void {
    switch (message.type) {
      case 'ping':
        this.sendToClient(ws, {
          type: 'pong',
          payload: {},
          timestamp: new Date().toISOString(),
        });
        break;

      case 'get_workflow_state':
        const currentWorkflow = workflowEvents.getCurrentWorkflow();
        this.sendToClient(ws, {
          type: 'workflow_state',
          payload: currentWorkflow,
          timestamp: new Date().toISOString(),
        });
        break;

      default:
        console.warn('Unknown WebSocket message type:', message.type);
        this.sendToClient(ws, {
          type: 'error',
          payload: { message: `Unknown message type: ${message.type}` },
          timestamp: new Date().toISOString(),
        });
    }
  }

  private sendToClient(ws: WebSocket, message: WebSocketMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify(message));
      } catch (error) {
        console.error('Failed to send message to WebSocket client:', error);
        this.clients.delete(ws);
      }
    }
  }

  private broadcast(message: WebSocketMessage): void {
    const messageStr = JSON.stringify(message);

    for (const ws of this.clients) {
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(messageStr);
        } catch (error) {
          console.error('Failed to broadcast message to WebSocket client:', error);
          this.clients.delete(ws);
        }
      }
    }
  }

  /**
   * Get the number of connected clients
   */
  getClientCount(): number {
    return this.clients.size;
  }

  /**
   * Close all WebSocket connections
   */
  close(): void {
    for (const ws of this.clients) {
      ws.close();
    }
    this.clients.clear();
    this.wss.close();
  }
}