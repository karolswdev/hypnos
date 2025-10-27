import { EventEmitter } from 'node:events';
import type { WebServerEvent, WorkflowState, WorkflowStepState } from './types.js';

/**
 * Workflow event emitter for real-time updates
 */
export class WorkflowEventEmitter extends EventEmitter {
  private currentWorkflow: WorkflowState | null = null;

  constructor() {
    super();
    this.setMaxListeners(100); // Allow many WebSocket connections
  }

  /**
   * Initialize a new workflow
   */
  initializeWorkflow(name: string, template: string, totalSteps: number): void {
    this.currentWorkflow = {
      name,
      template,
      status: 'running',
      currentStepIndex: 0,
      totalSteps,
      completedSteps: 0,
      startTime: new Date().toISOString(),
      steps: Array.from({ length: totalSteps }, (_, i) => ({
        id: `step-${i}`,
        name: `Step ${i + 1}`,
        agentId: '',
        agentName: '',
        status: 'pending' as const,
      })),
    };

    this.emit('workflow_started', {
      type: 'workflow_started',
      workflowName: name,
      workflowTemplate: template,
      timestamp: new Date().toISOString(),
      data: {
        totalSteps,
        completedSteps: 0,
        currentStepIndex: 0,
      },
    });
  }

  /**
   * Update the current step information
   */
  updateStep(index: number, stepInfo: {
    id: string;
    name: string;
    agentId: string;
    agentName: string;
    engine?: string;
    model?: string;
  }): void {
    if (!this.currentWorkflow) return;

    const step = this.currentWorkflow.steps[index];
    if (step) {
      Object.assign(step, stepInfo);
    }
  }

  /**
   * Mark a step as started
   */
  startStep(index: number): void {
    if (!this.currentWorkflow) return;

    const step = this.currentWorkflow.steps[index];
    if (!step) return;

    step.status = 'running';
    step.startTime = new Date().toISOString();
    this.currentWorkflow.currentStepIndex = index;

    this.emit('step_started', {
      type: 'step_started',
      stepId: step.id,
      stepName: step.name,
      agentId: step.agentId,
      agentName: step.agentName,
      engine: step.engine,
      model: step.model,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Add output to a running step
   */
  addStepOutput(index: number, output: string): void {
    if (!this.currentWorkflow) return;

    const step = this.currentWorkflow.steps[index];
    if (!step) return;

    if (!step.output) {
      step.output = '';
    }
    step.output += output;

    this.emit('step_output', {
      type: 'step_output',
      stepId: step.id,
      stepName: step.name,
      agentId: step.agentId,
      agentName: step.agentName,
      engine: step.engine,
      model: step.model,
      timestamp: new Date().toISOString(),
      data: { output },
    });
  }

  /**
   * Mark a step as completed with optional telemetry
   */
  completeStep(index: number, telemetry?: {
    duration?: number;
    cost?: number;
    tokens?: {
      input: number;
      output: number;
      cached?: number;
    };
  }): void {
    if (!this.currentWorkflow) return;

    const step = this.currentWorkflow.steps[index];
    if (!step) return;

    step.status = 'completed';
    step.endTime = new Date().toISOString();

    if (step.startTime) {
      step.duration = new Date(step.endTime).getTime() - new Date(step.startTime).getTime();
    }

    if (telemetry) {
      step.telemetry = telemetry;
    }

    this.currentWorkflow.completedSteps++;

    this.emit('step_completed', {
      type: 'step_completed',
      stepId: step.id,
      stepName: step.name,
      agentId: step.agentId,
      agentName: step.agentName,
      engine: step.engine,
      model: step.model,
      timestamp: new Date().toISOString(),
      data: {
        duration: step.duration,
        telemetry,
      },
    });
  }

  /**
   * Mark a step as failed
   */
  failStep(index: number, error: string): void {
    if (!this.currentWorkflow) return;

    const step = this.currentWorkflow.steps[index];
    if (!step) return;

    step.status = 'failed';
    step.endTime = new Date().toISOString();
    step.error = error;

    if (step.startTime) {
      step.duration = new Date(step.endTime).getTime() - new Date(step.startTime).getTime();
    }

    this.emit('step_failed', {
      type: 'step_failed',
      stepId: step.id,
      stepName: step.name,
      agentId: step.agentId,
      agentName: step.agentName,
      engine: step.engine,
      model: step.model,
      timestamp: new Date().toISOString(),
      data: { error },
    });
  }

  /**
   * Complete the current workflow
   */
  completeWorkflow(): void {
    if (!this.currentWorkflow) return;

    this.currentWorkflow.status = 'completed';
    this.currentWorkflow.endTime = new Date().toISOString();

    let duration = 0;
    if (this.currentWorkflow.startTime) {
      duration = new Date(this.currentWorkflow.endTime).getTime() - new Date(this.currentWorkflow.startTime).getTime();
    }

    this.emit('workflow_completed', {
      type: 'workflow_completed',
      workflowName: this.currentWorkflow.name,
      timestamp: new Date().toISOString(),
      data: {
        totalSteps: this.currentWorkflow.totalSteps,
        completedSteps: this.currentWorkflow.completedSteps,
        duration,
      },
    });
  }

  /**
   * Fail the current workflow
   */
  failWorkflow(error: string): void {
    if (!this.currentWorkflow) return;

    this.currentWorkflow.status = 'failed';
    this.currentWorkflow.endTime = new Date().toISOString();

    let duration = 0;
    if (this.currentWorkflow.startTime) {
      duration = new Date(this.currentWorkflow.endTime).getTime() - new Date(this.currentWorkflow.startTime).getTime();
    }

    this.emit('workflow_failed', {
      type: 'workflow_failed',
      workflowName: this.currentWorkflow.name,
      timestamp: new Date().toISOString(),
      data: {
        totalSteps: this.currentWorkflow.totalSteps,
        completedSteps: this.currentWorkflow.completedSteps,
        error,
        duration,
      },
    });
  }

  /**
   * Get the current workflow state
   */
  getCurrentWorkflow(): WorkflowState | null {
    return this.currentWorkflow ? { ...this.currentWorkflow } : null;
  }

  /**
   * Add agent memory update event
   */
  updateAgentMemory(agentId: string, content: string, memorySize: number): void {
    this.emit('agent_memory_updated', {
      type: 'agent_memory_updated',
      agentId,
      timestamp: new Date().toISOString(),
      data: {
        content,
        memorySize,
      },
    });
  }
}

// Export singleton instance
export const workflowEvents = new WorkflowEventEmitter();