/**
 * Workspace Context Manager for Hypnos
 *
 * Manages active workspace context per user and provides
 * workspace selection and switching functionality
 */

import { createLogger, Logger } from '../../utils/logger.js';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { homedir } from 'node:os';

export interface UserWorkspaceContext {
  userId: string;
  activeWorkspaceId?: string;
  lastUsedWorkspaceId?: string;
  workspaceHistory: string[];
  createdAt: string;
  lastActivity: string;
}

export interface WorkspaceStatus {
  id: string;
  name: string;
  description?: string;
  isActive: boolean;
  lastUsed: string;
  createdAt: string;
  hasProjects: boolean;
  fileCount: number;
  size: string;
  type?: string;
  lastGeneratedProject?: string;
}

export class WorkspaceContextManager {
  private logger: Logger;
  private contextsPath: string;
  private userContexts: Map<string, UserWorkspaceContext> = new Map();

  constructor() {
    this.logger = createLogger('workspace-context');
    this.contextsPath = path.join(homedir(), '.hypnos', 'workspace-contexts.json');
    this.loadContexts();
  }

  /**
   * Load user workspace contexts from file
   */
  private loadContexts(): void {
    try {
      if (fs.existsSync(this.contextsPath)) {
        const data = JSON.parse(fs.readFileSync(this.contextsPath, 'utf-8'));
        Object.entries(data).forEach(([userId, context]) => {
          this.userContexts.set(userId, context as UserWorkspaceContext);
        });
        this.logger.info(`Loaded ${this.userContexts.size} user workspace contexts`);
      }
    } catch (error) {
      this.logger.error('Failed to load workspace contexts:', error);
      this.userContexts.clear();
    }
  }

  /**
   * Save user workspace contexts to file
   */
  private saveContexts(): void {
    try {
      const contextsDir = path.dirname(this.contextsPath);
      if (!fs.existsSync(contextsDir)) {
        fs.mkdirSync(contextsDir, { recursive: true });
      }

      const data = Object.fromEntries(this.userContexts);
      fs.writeFileSync(this.contextsPath, JSON.stringify(data, null, 2));
      this.logger.debug('Saved workspace contexts');
    } catch (error) {
      this.logger.error('Failed to save workspace contexts:', error);
    }
  }

  /**
   * Get or create user context
   */
  private getOrCreateUserContext(userId: string): UserWorkspaceContext {
    let context = this.userContexts.get(userId);

    if (!context) {
      context = {
        userId,
        workspaceHistory: [],
        createdAt: new Date().toISOString(),
        lastActivity: new Date().toISOString()
      };
      this.userContexts.set(userId, context);
      this.saveContexts();
    }

    return context;
  }

  /**
   * Set active workspace for user
   */
  setActiveWorkspace(userId: string, workspaceId: string): void {
    const context = this.getOrCreateUserContext(userId);

    // Move previous active workspace to history if it exists
    if (context.activeWorkspaceId && context.activeWorkspaceId !== workspaceId) {
      context.lastUsedWorkspaceId = context.activeWorkspaceId;

      // Add to history (avoid duplicates)
      if (!context.workspaceHistory.includes(context.activeWorkspaceId)) {
        context.workspaceHistory.unshift(context.activeWorkspaceId);
        // Keep only last 10 in history
        context.workspaceHistory = context.workspaceHistory.slice(0, 10);
      }
    }

    context.activeWorkspaceId = workspaceId;
    context.lastActivity = new Date().toISOString();
    this.saveContexts();

    this.logger.info(`User ${userId} set active workspace to ${workspaceId}`);
  }

  /**
   * Get active workspace for user
   */
  getActiveWorkspace(userId: string): string | null {
    const context = this.userContexts.get(userId);
    return context?.activeWorkspaceId || null;
  }

  /**
   * Get user's workspace context
   */
  getUserContext(userId: string): UserWorkspaceContext | null {
    return this.userContexts.get(userId) || null;
  }

  /**
   * Get workspace history for user
   */
  getWorkspaceHistory(userId: string): string[] {
    const context = this.userContexts.get(userId);
    return context?.workspaceHistory || [];
  }

  /**
   * Switch to a different workspace
   */
  switchWorkspace(userId: string, workspaceId: string): boolean {
    const context = this.userContexts.get(userId);
    if (!context) {
      return false;
    }

    // Check if workspace is in history or is currently active
    const isValidWorkspace = context.workspaceHistory.includes(workspaceId) ||
                           context.activeWorkspaceId === workspaceId ||
                           context.lastUsedWorkspaceId === workspaceId;

    if (isValidWorkspace) {
      this.setActiveWorkspace(userId, workspaceId);
      return true;
    }

    return false;
  }

  /**
   * Clear active workspace (when workspace is deleted)
   */
  clearActiveWorkspace(userId: string, workspaceId: string): void {
    const context = this.userContexts.get(userId);
    if (!context) return;

    if (context.activeWorkspaceId === workspaceId) {
      context.activeWorkspaceId = context.lastUsedWorkspaceId;
      context.lastUsedWorkspaceId = undefined;
    }

    if (context.lastUsedWorkspaceId === workspaceId) {
      context.lastUsedWorkspaceId = undefined;
    }

    // Remove from history
    context.workspaceHistory = context.workspaceHistory.filter(id => id !== workspaceId);

    context.lastActivity = new Date().toISOString();
    this.saveContexts();
  }

  /**
   * Update workspace activity
   */
  updateWorkspaceActivity(userId: string, workspaceId: string): void {
    const context = this.userContexts.get(userId);
    if (!context) return;

    context.lastActivity = new Date().toISOString();

    // If this is a new workspace being used, add to history
    if (context.activeWorkspaceId !== workspaceId &&
        !context.workspaceHistory.includes(workspaceId)) {
      context.workspaceHistory.unshift(workspaceId);
      context.workspaceHistory = context.workspaceHistory.slice(0, 10);
    }

    this.saveContexts();
  }

  /**
   * Get user summary for display
   */
  getUserSummary(userId: string): {
    activeWorkspaceId?: string;
    lastUsedWorkspaceId?: string;
    recentWorkspaces: string[];
    totalWorkspaces: number;
    lastActivity: string;
  } {
    const context = this.userContexts.get(userId);

    if (!context) {
      return {
        recentWorkspaces: [],
        totalWorkspaces: 0,
        lastActivity: 'Never'
      };
    }

    return {
      activeWorkspaceId: context.activeWorkspaceId,
      lastUsedWorkspaceId: context.lastUsedWorkspaceId,
      recentWorkspaces: context.workspaceHistory.slice(0, 5),
      totalWorkspaces: context.workspaceHistory.length + (context.activeWorkspaceId ? 1 : 0),
      lastActivity: context.lastActivity
    };
  }

  /**
   * Clean up old contexts (optional maintenance)
   */
  cleanupOldContexts(maxAgeDays: number = 30): void {
    const cutoffTime = new Date();
    cutoffTime.setDate(cutoffTime.getDate() - maxAgeDays);

    let cleanedCount = 0;
    for (const [userId, context] of this.userContexts) {
      if (new Date(context.lastActivity) < cutoffTime) {
        this.userContexts.delete(userId);
        cleanedCount++;
      }
    }

    if (cleanedCount > 0) {
      this.saveContexts();
      this.logger.info(`Cleaned up ${cleanedCount} old workspace contexts`);
    }
  }
}