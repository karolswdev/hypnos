/**
 * Types for the real-time web server
 */

export interface WorkflowStepEvent {
  type: 'step_started' | 'step_completed' | 'step_failed' | 'step_output';
  stepId: string;
  stepName: string;
  agentId: string;
  agentName: string;
  engine?: string;
  model?: string;
  timestamp: string;
  data?: {
    output?: string;
    error?: string;
    duration?: number;
    telemetry?: {
      cost?: number;
      tokens?: {
        input: number;
        output: number;
        cached?: number;
      };
    };
  };
}

export interface WorkflowStatusEvent {
  type: 'workflow_started' | 'workflow_completed' | 'workflow_failed' | 'workflow_paused';
  workflowName: string;
  workflowTemplate?: string;
  timestamp: string;
  data?: {
    totalSteps?: number;
    completedSteps?: number;
    currentStepIndex?: number;
    error?: string;
    duration?: number;
  };
}

export interface AgentMemoryEvent {
  type: 'agent_memory_updated';
  agentId: string;
  timestamp: string;
  data: {
    content: string;
    memorySize: number;
  };
}

export type WebServerEvent = WorkflowStepEvent | WorkflowStatusEvent | AgentMemoryEvent;

export interface WebSocketMessage {
  type: string;
  payload: any;
  timestamp: string;
}

export interface WorkflowState {
  name: string;
  template: string;
  status: 'idle' | 'running' | 'completed' | 'failed' | 'paused';
  currentStepIndex?: number;
  totalSteps: number;
  completedSteps: number;
  startTime?: string;
  endTime?: string;
  steps: WorkflowStepState[];
}

export interface WorkflowStepState {
  id: string;
  name: string;
  agentId: string;
  agentName: string;
  engine?: string;
  model?: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
  startTime?: string;
  endTime?: string;
  duration?: number;
  output?: string;
  error?: string;
  telemetry?: {
    cost?: number;
    tokens?: {
      input: number;
      output: number;
      cached?: number;
    };
  };
}

export interface AgentMemory {
  agentId: string;
  content: string;
  timestamp: string;
  size: number;
}

export interface WebServerConfig {
  port: number;
  host: string;
  enableCors: boolean;
  autoOpen: boolean;
  staticDir?: string;
  cwd: string;
}