/**
 * Workflow Manager for Hypnos
 *
 * Manages workflow execution, tracking, and lifecycle
 * within the daemon context.
 */

import { EventEmitter } from 'node:events';
import { createLogger, type Logger } from '../utils/logger.js';
import type { HypnosConfig } from './config.js';

export interface WorkflowExecutionOptions {
  cwd: string;
  workflowName?: string;
  agentOverrides?: Record<string, any>;
  initiatedBy?: string;
  telegramChatId?: number;
}

export interface RunningWorkflow {
  id: string;
  directory: string;
  workflowName?: string;
  status: 'starting' | 'running' | 'completed' | 'failed' | 'stopped';
  startTime: Date;
  endTime?: Date;
  initiatedBy?: string;
  telegramChatId?: number;
  agentOverrides?: Record<string, any>;
  progress?: {
    currentStep: number;
    totalSteps: number;
    currentAgent: string;
  };
  result?: any;
  error?: Error;
}

export class WorkflowManager extends EventEmitter {
  private logger: Logger;
  private runningWorkflows: Map<string, RunningWorkflow> = new Map();
  private workflowCounter: number = 0;
  private maxConcurrentWorkflows: number;

  constructor(private config: HypnosConfig) {
    super();
    this.logger = createLogger('workflow-manager');
    this.maxConcurrentWorkflows = config.daemon.maxWorkflows;
  }

  /**
   * Execute a workflow in specified directory
   */
  async executeWorkflow(options: WorkflowExecutionOptions): Promise<string> {
    // Check concurrent workflow limit
    if (this.runningWorkflows.size >= this.maxConcurrentWorkflows) {
      throw new Error(`Maximum concurrent workflows (${this.maxConcurrentWorkflows}) reached`);
    }

    const workflowId = this.generateWorkflowId();
    const workflow: RunningWorkflow = {
      id: workflowId,
      directory: options.cwd,
      workflowName: options.workflowName,
      status: 'starting',
      startTime: new Date(),
      initiatedBy: options.initiatedBy,
      telegramChatId: options.telegramChatId,
      agentOverrides: options.agentOverrides,
    };

    this.runningWorkflows.set(workflowId, workflow);
    this.logger.info(`Starting workflow execution: ${workflowId} in ${options.cwd}`);

    this.emit('workflowStarted', workflow);

    try {
      // Update status to running
      workflow.status = 'running';
      this.emit('workflowStatusChanged', workflow);

      // Execute the actual workflow
      const result = await this.runWorkflow(workflow, options);

      // Mark as completed
      workflow.status = 'completed';
      workflow.endTime = new Date();
      workflow.result = result;

      this.logger.info(`Workflow completed: ${workflowId}`);
      this.emit('workflowCompleted', workflow);

      return workflowId;

    } catch (error) {
      // Mark as failed
      workflow.status = 'failed';
      workflow.endTime = new Date();
      workflow.error = error as Error;

      this.logger.error(`Workflow failed: ${workflowId}`, error);
      this.emit('workflowFailed', workflow);
      throw error;

    } finally {
      // Clean up after a delay to allow for final status checks
      setTimeout(() => {
        this.runningWorkflows.delete(workflowId);
      }, 5 * 60 * 1000); // Keep for 5 minutes
    }
  }

  /**
   * Stop a running workflow
   */
  async stopWorkflow(workflowId: string): Promise<boolean> {
    const workflow = this.runningWorkflows.get(workflowId);
    if (!workflow) {
      return false;
    }

    if (workflow.status !== 'running') {
      return false;
    }

    workflow.status = 'stopped';
    workflow.endTime = new Date();

    this.logger.info(`Workflow stopped: ${workflowId}`);
    this.emit('workflowStopped', workflow);

    // Note: Actual workflow stopping would depend on the execution engine
    // This would involve sending a stop signal to the running process

    return true;
  }

  /**
   * Get running workflow by ID
   */
  getWorkflow(workflowId: string): RunningWorkflow | undefined {
    return this.runningWorkflows.get(workflowId);
  }

  /**
   * Get all running workflows
   */
  getRunningWorkflows(): RunningWorkflow[] {
    return Array.from(this.runningWorkflows.values());
  }

  /**
   * Get workflow statistics
   */
  getStats() {
    const workflows = this.getRunningWorkflows();
    return {
      total: workflows.length,
      running: workflows.filter(w => w.status === 'running').length,
      completed: workflows.filter(w => w.status === 'completed').length,
      failed: workflows.filter(w => w.status === 'failed').length,
      stopped: workflows.filter(w => w.status === 'stopped').length,
      maxConcurrent: this.maxConcurrentWorkflows,
    };
  }

  /**
   * Update workflow progress
   */
  updateWorkflowProgress(workflowId: string, progress: RunningWorkflow['progress']): void {
    const workflow = this.runningWorkflows.get(workflowId);
    if (workflow) {
      workflow.progress = progress;
      this.emit('workflowProgress', workflow);
    }
  }

  /**
   * Shutdown workflow manager
   */
  async shutdown(): Promise<void> {
    this.logger.info('Shutting down workflow manager...');

    // Stop all running workflows
    const runningWorkflows = Array.from(this.runningWorkflows.values())
      .filter(w => w.status === 'running');

    for (const workflow of runningWorkflows) {
      try {
        await this.stopWorkflow(workflow.id);
      } catch (error) {
        this.logger.error(`Failed to stop workflow ${workflow.id}:`, error);
      }
    }

    this.logger.info('Workflow manager shutdown complete');
  }

  /**
   * Run the actual workflow execution
   */
  private async runWorkflow(
    workflow: RunningWorkflow,
    options: WorkflowExecutionOptions
  ): Promise<any> {
    this.logger.info(`Executing workflow in ${options.cwd}`);

    // This would integrate with the existing CodeMachine workflow execution
    // For now, we'll simulate the execution

    // Update progress
    this.updateWorkflowProgress(workflow.id, {
      currentStep: 1,
      totalSteps: 3,
      currentAgent: 'architecture-agent',
    });

    // Simulate workflow execution time
    await new Promise(resolve => setTimeout(resolve, 2000));

    this.updateWorkflowProgress(workflow.id, {
      currentStep: 2,
      totalSteps: 3,
      currentAgent: 'planning-agent',
    });

    await new Promise(resolve => setTimeout(resolve, 2000));

    this.updateWorkflowProgress(workflow.id, {
      currentStep: 3,
      totalSteps: 3,
      currentAgent: 'implementation-agent',
    });

    await new Promise(resolve => setTimeout(resolve, 1000));

    // Return mock result
    return {
      success: true,
      output: 'Workflow completed successfully',
      duration: Date.now() - workflow.startTime.getTime(),
      filesCreated: ['index.js', 'package.json', 'README.md'],
    };
  }

  /**
   * Generate unique workflow ID
   */
  private generateWorkflowId(): string {
    return `workflow_${Date.now()}_${++this.workflowCounter}`;
  }
}