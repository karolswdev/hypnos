/**
 * Workspace Manager for Hypnos
 *
 * Provides secure workspace isolation and management for workflow execution.
 * All work is contained within ~/.hypnos/workspaces/ for security.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { homedir } from 'node:os';
import { createLogger, type Logger } from '../utils/logger.js';

export interface Workspace {
  id: string;
  name: string;
  path: string;
  createdAt: string;
  lastUsed?: string;
  owner: string; // Telegram user ID who created it
  description?: string;
  tags: string[];
  size: number; // Size in bytes
  fileCount: number;
  isActive: boolean;
}

export interface CreateWorkspaceOptions {
  name: string;
  description?: string;
  tags?: string[];
  owner: string; // Telegram user ID
}

export class WorkspaceManager {
  private workspacesDir: string;
  private logger: Logger;
  private workspaces: Map<string, Workspace> = new Map();

  constructor(dataDir?: string) {
    this.logger = createLogger('workspace-manager');
    this.workspacesDir = path.join(dataDir || path.join(homedir(), '.hypnos'), 'workspaces');
    this.ensureWorkspacesDirectory();
    this.loadWorkspaces();
  }

  /**
   * Create a new workspace
   */
  async createWorkspace(options: CreateWorkspaceOptions): Promise<Workspace> {
    const workspaceId = this.generateWorkspaceId(options.name, options.owner);
    const workspacePath = path.join(this.workspacesDir, workspaceId);

    // Validate workspace name
    if (!this.isValidWorkspaceName(options.name)) {
      throw new Error(`Invalid workspace name: ${options.name}. Must be alphanumeric with hyphens/underscores, max 50 chars.`);
    }

    // Check if workspace already exists for this owner
    const existingWorkspace = this.findWorkspaceByName(options.name, options.owner);
    if (existingWorkspace) {
      throw new Error(`Workspace "${options.name}" already exists. Use a different name or delete the existing one.`);
    }

    try {
      // Create workspace directory
      fs.mkdirSync(workspacePath, { recursive: true });

      // Create subdirectories
      const subdirs = ['projects', 'temp', 'logs', 'outputs', '.codemachine'];
      for (const subdir of subdirs) {
        fs.mkdirSync(path.join(workspacePath, subdir), { recursive: true });
      }

      // Create workspace metadata
      const workspace: Workspace = {
        id: workspaceId,
        name: options.name,
        path: workspacePath,
        createdAt: new Date().toISOString(),
        owner: options.owner,
        description: options.description,
        tags: options.tags || [],
        size: 0,
        fileCount: 0,
        isActive: true,
      };

      // Save workspace metadata
      await this.saveWorkspace(workspace);

      // Create README file
      const readmeContent = this.generateWorkspaceReadme(workspace);
      fs.writeFileSync(path.join(workspacePath, 'README.md'), readmeContent);

      this.logger.info(`Created workspace: ${workspace.name} (${workspaceId}) for user ${options.owner}`);
      return workspace;

    } catch (error) {
      this.logger.error(`Failed to create workspace ${options.name}:`, error);
      // Clean up on failure
      if (fs.existsSync(workspacePath)) {
        fs.rmSync(workspacePath, { recursive: true, force: true });
      }
      throw error;
    }
  }

  /**
   * Get workspace by ID
   */
  getWorkspace(workspaceId: string): Workspace | undefined {
    return this.workspaces.get(workspaceId);
  }

  /**
   * Get workspace by name and owner
   */
  getWorkspaceByName(name: string, owner: string): Workspace | undefined {
    return this.findWorkspaceByName(name, owner);
  }

  /**
   * List workspaces for a user
   */
  listWorkspaces(owner?: string): Workspace[] {
    let workspaces = Array.from(this.workspaces.values());

    if (owner) {
      workspaces = workspaces.filter(ws => ws.owner === owner);
    }

    // Sort by last used (most recent first)
    return workspaces.sort((a, b) => {
      const aTime = a.lastUsed ? new Date(a.lastUsed).getTime() : 0;
      const bTime = b.lastUsed ? new Date(b.lastUsed).getTime() : 0;
      return bTime - aTime;
    });
  }

  /**
   * Delete a workspace
   */
  async deleteWorkspace(workspaceId: string, requesterId: string): Promise<boolean> {
    const workspace = this.workspaces.get(workspaceId);
    if (!workspace) {
      return false;
    }

    // Check permissions (owner or admin can delete)
    if (workspace.owner !== requesterId) {
      throw new Error(`Access denied: Only workspace owner can delete workspace`);
    }

    try {
      // Delete the workspace directory
      if (fs.existsSync(workspace.path)) {
        fs.rmSync(workspace.path, { recursive: true, force: true });
      }

      // Remove from memory and metadata
      this.workspaces.delete(workspaceId);
      await this.deleteWorkspaceMetadata(workspaceId);

      this.logger.info(`Deleted workspace: ${workspace.name} (${workspaceId})`);
      return true;

    } catch (error) {
      this.logger.error(`Failed to delete workspace ${workspaceId}:`, error);
      throw error;
    }
  }

  /**
   * Update workspace usage
   */
  async updateWorkspaceUsage(workspaceId: string): Promise<void> {
    const workspace = this.workspaces.get(workspaceId);
    if (!workspace) return;

    try {
      // Update last used time
      workspace.lastUsed = new Date().toISOString();

      // Calculate size and file count
      const stats = this.calculateWorkspaceStats(workspace.path);
      workspace.size = stats.size;
      workspace.fileCount = stats.fileCount;

      // Save updated metadata
      await this.saveWorkspace(workspace);

    } catch (error) {
      this.logger.error(`Failed to update workspace usage for ${workspaceId}:`, error);
    }
  }

  /**
   * Validate workspace access
   */
  validateWorkspaceAccess(workspaceId: string, userId: string): boolean {
    const workspace = this.workspaces.get(workspaceId);
    return workspace !== undefined && workspace.owner === userId;
  }

  /**
   * Get workspace statistics
   */
  getStats(owner?: string) {
    const workspaces = this.listWorkspaces(owner);
    const totalSize = workspaces.reduce((sum, ws) => sum + ws.size, 0);
    const totalFiles = workspaces.reduce((sum, ws) => sum + ws.fileCount, 0);
    const activeWorkspaces = workspaces.filter(ws => ws.isActive).length;

    return {
      totalWorkspaces: workspaces.length,
      activeWorkspaces,
      totalSize,
      totalFiles,
      averageSize: workspaces.length > 0 ? Math.round(totalSize / workspaces.length) : 0,
    };
  }

  /**
   * Search workspaces
   */
  searchWorkspaces(query: string, owner?: string): Workspace[] {
    const workspaces = this.listWorkspaces(owner);
    const lowercaseQuery = query.toLowerCase();

    return workspaces.filter(workspace =>
      workspace.name.toLowerCase().includes(lowercaseQuery) ||
      (workspace.description && workspace.description.toLowerCase().includes(lowercaseQuery)) ||
      workspace.tags.some(tag => tag.toLowerCase().includes(lowercaseQuery))
    );
  }

  /**
   * Get safe workspace path (validates and returns canonical path)
   */
  getSafeWorkspacePath(workspaceId: string, userId: string): string | null {
    const workspace = this.workspaces.get(workspaceId);
    if (!workspace || workspace.owner !== userId) {
      return null;
    }

    // Ensure the path is within the workspaces directory
    const resolvedPath = path.resolve(workspace.path);
    const workspacesDirPath = path.resolve(this.workspacesDir);

    if (!resolvedPath.startsWith(workspacesDirPath)) {
      this.logger.warn(`Attempted workspace path traversal: ${resolvedPath}`);
      return null;
    }

    return resolvedPath;
  }

  /**
   * Ensure workspaces directory exists
   */
  private ensureWorkspacesDirectory(): void {
    if (!fs.existsSync(this.workspacesDir)) {
      fs.mkdirSync(this.workspacesDir, { recursive: true });
      this.logger.info(`Created workspaces directory: ${this.workspacesDir}`);
    }

    // Create .gitkeep to ensure directory is tracked
    const gitkeepPath = path.join(this.workspacesDir, '.gitkeep');
    if (!fs.existsSync(gitkeepPath)) {
      fs.writeFileSync(gitkeepPath, '# This file ensures the workspaces directory is tracked by git\n');
    }
  }

  /**
   * Load existing workspaces from metadata
   */
  private loadWorkspaces(): void {
    try {
      const metadataDir = path.join(this.workspacesDir, '.metadata');
      if (!fs.existsSync(metadataDir)) {
        fs.mkdirSync(metadataDir, { recursive: true });
        return;
      }

      const files = fs.readdirSync(metadataDir);
      let loadedCount = 0;

      for (const file of files) {
        if (file.endsWith('.json')) {
          try {
            const metadataPath = path.join(metadataDir, file);
            const workspaceData = JSON.parse(fs.readFileSync(metadataPath, 'utf-8'));

            if (this.isValidWorkspaceData(workspaceData)) {
              this.workspaces.set(workspaceData.id, workspaceData);
              loadedCount++;
            } else {
              this.logger.warn(`Invalid workspace metadata: ${file}`);
            }
          } catch (error) {
            this.logger.error(`Failed to load workspace metadata ${file}:`, error);
          }
        }
      }

      this.logger.info(`Loaded ${loadedCount} workspaces from metadata`);

    } catch (error) {
      this.logger.error('Failed to load workspaces:', error);
    }
  }

  /**
   * Save workspace metadata
   */
  private async saveWorkspace(workspace: Workspace): Promise<void> {
    try {
      const metadataDir = path.join(this.workspacesDir, '.metadata');
      if (!fs.existsSync(metadataDir)) {
        fs.mkdirSync(metadataDir, { recursive: true });
      }

      const metadataPath = path.join(metadataDir, `${workspace.id}.json`);
      fs.writeFileSync(metadataPath, JSON.stringify(workspace, null, 2));

      this.workspaces.set(workspace.id, workspace);

    } catch (error) {
      this.logger.error(`Failed to save workspace metadata for ${workspace.id}:`, error);
      throw error;
    }
  }

  /**
   * Delete workspace metadata
   */
  private async deleteWorkspaceMetadata(workspaceId: string): Promise<void> {
    try {
      const metadataPath = path.join(this.workspacesDir, '.metadata', `${workspaceId}.json`);
      if (fs.existsSync(metadataPath)) {
        fs.unlinkSync(metadataPath);
      }
    } catch (error) {
      this.logger.error(`Failed to delete workspace metadata for ${workspaceId}:`, error);
    }
  }

  /**
   * Generate unique workspace ID
   */
  private generateWorkspaceId(name: string, owner: string): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substr(2, 9);
    const sanitizedName = name.toLowerCase().replace(/[^a-z0-9]/g, '-');
    return `${sanitizedName}-${timestamp}-${random}`;
  }

  /**
   * Find workspace by name and owner
   */
  private findWorkspaceByName(name: string, owner: string): Workspace | undefined {
    return Array.from(this.workspaces.values()).find(
      ws => ws.name === name && ws.owner === owner
    );
  }

  /**
   * Validate workspace name
   */
  private isValidWorkspaceName(name: string): boolean {
    // Allow alphanumeric characters, hyphens, and underscores
    // Length between 1 and 50 characters
    const nameRegex = /^[a-zA-Z0-9_-]{1,50}$/;
    return nameRegex.test(name);
  }

  /**
   * Validate workspace data
   */
  private isValidWorkspaceData(data: any): data is Workspace {
    return data &&
           typeof data.id === 'string' &&
           typeof data.name === 'string' &&
           typeof data.path === 'string' &&
           typeof data.createdAt === 'string' &&
           typeof data.owner === 'string';
  }

  /**
   * Calculate workspace statistics
   */
  private calculateWorkspaceStats(workspacePath: string): { size: number; fileCount: number } {
    let size = 0;
    let fileCount = 0;

    try {
      if (fs.existsSync(workspacePath)) {
        const files = this.getAllFiles(workspacePath);
        for (const file of files) {
          try {
            const stats = fs.statSync(file);
            if (stats.isFile()) {
              size += stats.size;
              fileCount++;
            }
          } catch (error) {
            // Skip files that can't be accessed
          }
        }
      }
    } catch (error) {
      this.logger.error(`Failed to calculate workspace stats for ${workspacePath}:`, error);
    }

    return { size, fileCount };
  }

  /**
   * Get all files in directory recursively
   */
  private getAllFiles(dirPath: string): string[] {
    const files: string[] = [];

    try {
      const items = fs.readdirSync(dirPath);
      for (const item of items) {
        const fullPath = path.join(dirPath, item);
        const stats = fs.statSync(fullPath);

        if (stats.isDirectory()) {
          files.push(...this.getAllFiles(fullPath));
        } else {
          files.push(fullPath);
        }
      }
    } catch (error) {
      // Skip directories that can't be accessed
    }

    return files;
  }

  /**
   * Generate workspace README content
   */
  private generateWorkspaceReadme(workspace: Workspace): string {
    return `# ${workspace.name}

**Workspace ID:** \`${workspace.id}\`
**Created:** ${new Date(workspace.createdAt).toLocaleString()}
**Owner:** User ${workspace.owner}

${workspace.description ? `\n**Description:** ${workspace.description}\n` : ''}

## 📁 Directory Structure

\`\`\`
${workspace.name}/
├── projects/          # Your project files
├── temp/              # Temporary files
├── logs/              # Workspace logs
├── outputs/           # Generated outputs
├── .codemachine/      # CodeMachine configuration
└── README.md          # This file
\`\`\`

## 🚀 Getting Started

This workspace is managed by Hypnos daemon. All workflow execution will be contained within this directory for security and isolation.

## 🔐 Security

- This workspace is isolated from your main filesystem
- Only the workspace owner can access and modify files
- All operations are logged and monitored

## 📊 Workspace Stats

- **Size:** Calculated on demand
- **Files:** Tracked automatically
- **Last Used:** Updated when workspace is accessed

---
*Generated by Hypnos - Workflow Automation Daemon*
`;
  }

  /**
   * Get workspaces directory path
   */
  getWorkspacesDirectory(): string {
    return this.workspacesDir;
  }
}