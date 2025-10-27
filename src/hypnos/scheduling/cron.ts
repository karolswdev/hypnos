/**
 * Cron Scheduler for Hypnos
 *
 * Provides cron-based scheduling for automated workflow execution,
 * task management, and periodic maintenance jobs.
 */

import { EventEmitter } from 'node:events';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { createLogger, type Logger } from '../utils/logger.js';

export interface CronConfig {
  enabled: boolean;
  timezone: string;
  maxConcurrentJobs: number;
}

export interface ScheduledJob {
  id: string;
  name: string;
  cronExpression: string;
  directory: string;
  workflowName?: string;
  agentOverrides?: Record<string, any>;
  enabled: boolean;
  timezone?: string;
  maxRetries: number;
  retryDelay: number; // minutes
  tags: string[];
  createdAt: string;
  lastRun?: string;
  nextRun?: string;
  runCount: number;
  failureCount: number;
}

export interface ScheduledJobOptions {
  directory: string;
  workflowName?: string;
  agentOverrides?: Record<string, any>;
  initiatedBy?: string;
}

/**
 * Simple cron parser implementation
 * In production, you might want to use a library like node-cron
 */
class CronParser {
  /**
   * Parse cron expression and get next run time
   */
  static getNextRun(cronExpression: string, timezone = 'UTC'): Date {
    // This is a simplified implementation
    // In production, use a proper cron library
    const now = new Date();

    // For demo purposes, schedule for 1 hour from now
    const nextRun = new Date(now.getTime() + 60 * 60 * 1000);

    return nextRun;
  }

  /**
   * Validate cron expression
   */
  static isValid(cronExpression: string): boolean {
    // Basic validation - in production, use proper cron validation
    const parts = cronExpression.split(' ');
    if (parts.length !== 5) return false;

    // Simple pattern check
    const pattern = /^(\*|\d+|\d+-\d+|\d+\/\d+|\*,\d+)$/; // Simplified
    return parts.every(part => pattern.test(part));
  }
}

export class CronScheduler extends EventEmitter {
  private jobs: Map<string, ScheduledJob> = new Map();
  private intervals: Map<string, NodeJS.Timeout> = new Map();
  private runningJobs: Set<string> = new Set();
  private logger: Logger;
  private isRunning: boolean = false;

  constructor(private config: CronConfig) {
    super();
    this.logger = createLogger('cron-scheduler');
  }

  /**
   * Start the cron scheduler
   */
  async start(): Promise<void> {
    if (!this.config.enabled) {
      this.logger.info('Cron scheduler disabled in configuration');
      return;
    }

    try {
      this.logger.info('Starting cron scheduler...');

      // Load existing jobs
      await this.loadJobs();

      // Schedule all enabled jobs
      for (const job of this.jobs.values()) {
        if (job.enabled) {
          this.scheduleJob(job);
        }
      }

      this.isRunning = true;
      this.logger.info(`Cron scheduler started with ${this.jobs.size} jobs`);
      this.emit('started');

    } catch (error) {
      this.logger.error('Failed to start cron scheduler:', error);
      this.emit('error', error);
      throw error;
    }
  }

  /**
   * Stop the cron scheduler
   */
  async stop(): Promise<void> {
    if (!this.isRunning) return;

    try {
      this.logger.info('Stopping cron scheduler...');

      // Clear all intervals
      for (const [jobId, interval] of this.intervals) {
        clearInterval(interval);
        this.intervals.delete(jobId);
      }

      this.isRunning = false;
      this.logger.info('Cron scheduler stopped');
      this.emit('stopped');

    } catch (error) {
      this.logger.error('Error stopping cron scheduler:', error);
      this.emit('error', error);
    }
  }

  /**
   * Check if scheduler is running
   */
  isRunning(): boolean {
    return this.isRunning;
  }

  /**
   * Add a new scheduled job
   */
  async addJob(jobData: Omit<ScheduledJob, 'id' | 'createdAt' | 'runCount' | 'failureCount'>): Promise<string> {
    const jobId = this.generateJobId();

    const job: ScheduledJob = {
      ...jobData,
      id: jobId,
      createdAt: new Date().toISOString(),
      runCount: 0,
      failureCount: 0,
    };

    // Validate cron expression
    if (!CronParser.isValid(job.cronExpression)) {
      throw new Error(`Invalid cron expression: ${job.cronExpression}`);
    }

    // Calculate next run time
    job.nextRun = CronParser.getNextRun(job.cronExpression, job.timezone || this.config.timezone).toISOString();

    this.jobs.set(jobId, job);
    await this.saveJobs();

    if (job.enabled && this.isRunning) {
      this.scheduleJob(job);
    }

    this.logger.info(`Added scheduled job: ${job.name} (${jobId})`);
    this.emit('jobAdded', job);

    return jobId;
  }

  /**
   * Update an existing job
   */
  async updateJob(jobId: string, updates: Partial<ScheduledJob>): Promise<boolean> {
    const job = this.jobs.get(jobId);
    if (!job) return false;

    // Update job properties
    const updatedJob = { ...job, ...updates };

    // Recalculate next run if cron expression changed
    if (updates.cronExpression) {
      if (!CronParser.isValid(updates.cronExpression)) {
        throw new Error(`Invalid cron expression: ${updates.cronExpression}`);
      }
      updatedJob.nextRun = CronParser.getNextRun(
        updates.cronExpression,
        updatedJob.timezone || this.config.timezone
      ).toISOString();
    }

    this.jobs.set(jobId, updatedJob);
    await this.saveJobs();

    // Reschedule if enabled
    if (this.isRunning) {
      this.unscheduleJob(jobId);
      if (updatedJob.enabled) {
        this.scheduleJob(updatedJob);
      }
    }

    this.logger.info(`Updated scheduled job: ${updatedJob.name} (${jobId})`);
    this.emit('jobUpdated', updatedJob);

    return true;
  }

  /**
   * Remove a scheduled job
   */
  async removeJob(jobId: string): Promise<boolean> {
    const job = this.jobs.get(jobId);
    if (!job) return false;

    this.unscheduleJob(jobId);
    this.jobs.delete(jobId);
    await this.saveJobs();

    this.logger.info(`Removed scheduled job: ${job.name} (${jobId})`);
    this.emit('jobRemoved', job);

    return true;
  }

  /**
   * Enable/disable a job
   */
  async toggleJob(jobId: string, enabled: boolean): Promise<boolean> {
    return this.updateJob(jobId, { enabled });
  }

  /**
   * Get all jobs
   */
  getJobs(): ScheduledJob[] {
    return Array.from(this.jobs.values());
  }

  /**
   * Get job by ID
   */
  getJob(jobId: string): ScheduledJob | undefined {
    return this.jobs.get(jobId);
  }

  /**
   * Get jobs by tag
   */
  getJobsByTag(tag: string): ScheduledJob[] {
    return this.getJobs().filter(job => job.tags.includes(tag));
  }

  /**
   * Get running jobs
   */
  getRunningJobs(): string[] {
    return Array.from(this.runningJobs);
  }

  /**
   * Manually trigger a job
   */
  async triggerJob(jobId: string, initiatedBy?: string): Promise<boolean> {
    const job = this.jobs.get(jobId);
    if (!job) return false;

    if (this.runningJobs.has(jobId)) {
      this.logger.warn(`Job ${jobId} is already running`);
      return false;
    }

    await this.executeJob(job, initiatedBy || 'manual');
    return true;
  }

  /**
   * Schedule a single job
   */
  private scheduleJob(job: ScheduledJob): void {
    if (!job.enabled) return;

    const now = new Date();
    const nextRun = new Date(job.nextRun!);
    const delay = nextRun.getTime() - now.getTime();

    if (delay <= 0) {
      // Job should run now
      this.executeJob(job);
      return;
    }

    // Schedule for future execution
    const timeout = setTimeout(() => {
      this.executeJob(job);
    }, delay);

    this.intervals.set(job.id, timeout);
    this.logger.debug(`Scheduled job ${job.name} to run at ${nextRun.toISOString()}`);
  }

  /**
   * Unschedule a job
   */
  private unscheduleJob(jobId: string): void {
    const timeout = this.intervals.get(jobId);
    if (timeout) {
      clearTimeout(timeout);
      this.intervals.delete(jobId);
    }
  }

  /**
   * Execute a scheduled job
   */
  private async executeJob(job: ScheduledJob, initiatedBy?: string): Promise<void> {
    if (this.runningJobs.has(job.id)) return;

    // Check concurrent job limit
    if (this.runningJobs.size >= this.config.maxConcurrentJobs) {
      this.logger.warn(`Max concurrent jobs reached, skipping job ${job.name}`);
      return;
    }

    this.runningJobs.add(job.id);
    job.lastRun = new Date().toISOString();
    job.runCount++;

    this.logger.info(`Executing scheduled job: ${job.name} in ${job.directory}`);
    this.emit('jobStarted', job);

    try {
      // Emit event for daemon to execute workflow
      this.emit('scheduledExecution', {
        jobId: job.id,
        jobName: job.name,
        options: {
          directory: job.directory,
          workflowName: job.workflowName,
          agentOverrides: job.agentOverrides,
          initiatedBy: initiatedBy || `schedule:${job.name}`,
        }
      });

      // Calculate next run time
      job.nextRun = CronParser.getNextRun(
        job.cronExpression,
        job.timezone || this.config.timezone
      ).toISOString();

      // Reschedule next run
      if (job.enabled) {
        this.scheduleJob(job);
      }

      this.logger.info(`Completed scheduled job: ${job.name}`);
      this.emit('jobCompleted', job);

    } catch (error) {
      job.failureCount++;
      this.logger.error(`Failed scheduled job ${job.name}:`, error);
      this.emit('jobFailed', { job, error });

      // Retry logic
      if (job.failureCount <= job.maxRetries) {
        this.logger.info(`Retrying job ${job.name} in ${job.retryDelay} minutes (attempt ${job.failureCount}/${job.maxRetries})`);

        setTimeout(() => {
          this.executeJob(job, `retry:${job.failureCount}`);
        }, job.retryDelay * 60 * 1000);
      }
    } finally {
      this.runningJobs.delete(job.id);
      await this.saveJobs();
    }
  }

  /**
   * Generate unique job ID
   */
  private generateJobId(): string {
    return `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Save jobs to file
   */
  private async saveJobs(): Promise<void> {
    try {
      const jobsData = {
        version: '1.0',
        lastUpdated: new Date().toISOString(),
        jobs: Array.from(this.jobs.values())
      };

      const jobsFile = path.join(process.cwd(), '.hypnos', 'scheduled-jobs.json');
      const jobsDir = path.dirname(jobsFile);

      if (!fs.existsSync(jobsDir)) {
        fs.mkdirSync(jobsDir, { recursive: true });
      }

      fs.writeFileSync(jobsFile, JSON.stringify(jobsData, null, 2));
      this.logger.debug('Saved scheduled jobs to file');

    } catch (error) {
      this.logger.error('Failed to save scheduled jobs:', error);
    }
  }

  /**
   * Load jobs from file
   */
  private async loadJobs(): Promise<void> {
    try {
      const jobsFile = path.join(process.cwd(), '.hypnos', 'scheduled-jobs.json');

      if (!fs.existsSync(jobsFile)) {
        this.logger.info('No existing scheduled jobs file found');
        return;
      }

      const jobsData = JSON.parse(fs.readFileSync(jobsFile, 'utf-8'));

      if (jobsData.version && jobsData.jobs) {
        for (const job of jobsData.jobs) {
          this.jobs.set(job.id, job);
        }
        this.logger.info(`Loaded ${this.jobs.size} scheduled jobs from file`);
      }

    } catch (error) {
      this.logger.error('Failed to load scheduled jobs:', error);
    }
  }

  /**
   * Get scheduler statistics
   */
  getStats() {
    const jobs = this.getJobs();
    return {
      totalJobs: jobs.length,
      enabledJobs: jobs.filter(j => j.enabled).length,
      disabledJobs: jobs.filter(j => !j.enabled).length,
      runningJobs: this.runningJobs.size,
      maxConcurrentJobs: this.config.maxConcurrentJobs,
      timezone: this.config.timezone,
      uptime: this.isRunning ? Date.now() - (this as any).startTime : 0
    };
  }
}