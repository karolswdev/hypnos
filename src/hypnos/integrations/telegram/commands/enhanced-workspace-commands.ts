/**
 * Enhanced Workspace Commands with Context Management
 *
 * Provides workspace selection, switching, and overview functionality
 */

import { TelegramMessage } from '../bot.js';
import { WorkspaceManager } from '../../../core/workspace-manager.js';
import { WorkspaceContextManager } from '../../../core/workspace-context.js';
import { createLogger, Logger } from '../../../utils/logger.js';
import * as fs from 'node:fs';
import * as path from 'node:path';

export class EnhancedWorkspaceCommands {
  private logger: Logger;
  private contextManager: WorkspaceContextManager;

  constructor(
    private bot: any,
    private workspaceManager: WorkspaceManager,
    private config: any
  ) {
    this.logger = createLogger('enhanced-workspace-commands');
    this.contextManager = new WorkspaceContextManager();
  }

  /**
   * Handle /workspaces command - Show workspace overview with context
   */
  async showWorkspaceOverview(msg: TelegramMessage, args: string[]): Promise<void> {
    const userId = msg.from.id.toString();
    const chatId = msg.chat.id;

    try {
      // Get all user workspaces
      const workspaces = this.workspaceManager.listWorkspaces(userId);
      const userContext = this.contextManager.getUserContext(userId);
      const activeWorkspaceId = this.contextManager.getActiveWorkspace(userId);

      if (workspaces.length === 0) {
        await this.bot.sendMessage(chatId,
          `📂 *Your Workspaces*

You don't have any workspaces yet.

*Create your first workspace:*
\`/workspace create <name> [description]\`

*Examples:*
• \`/workspace create my-projects\`
• \`/workspace create web-dev "For web development projects"\``,
          { parse_mode: 'Markdown' }
        );
        return;
      }

      let message = `📂 *Your Workspaces Overview*\n\n`;

      // Show active workspace status
      if (activeWorkspaceId) {
        const activeWorkspace = workspaces.find(ws => ws.id === activeWorkspaceId);
        if (activeWorkspace) {
          message += `🎯 *Active Workspace:* ${activeWorkspace.name}\n`;
          message += `🆔 ID: \`${activeWorkspace.id}\`\n`;
          message += `📅 Created: ${new Date(activeWorkspace.createdAt).toLocaleDateString()}\n`;
          message += `📁 Path: \`${activeWorkspace.path}\`\n\n`;
        }
      } else {
        message += `⚠️ *No active workspace selected*\n\n`;
      }

      // Show all workspaces with status
      message += `📋 *All Workspaces (${workspaces.length})*\n\n`;

      workspaces.forEach((workspace, index) => {
        const isActive = workspace.id === activeWorkspaceId;
        const lastUsed = workspace.lastUsed ? new Date(workspace.lastUsed).toLocaleDateString() : 'Never';
        const sizeText = this.formatFileSize(workspace.size);

        const statusEmoji = isActive ? '🟢' : '⚪';
        const activeIndicator = isActive ? ' (ACTIVE)' : '';

        message += `${statusEmoji} *${index + 1}. ${workspace.name}*${activeIndicator}\n`;
        message += `   🆔 \`${workspace.id}\`\n`;
        message += `   📅 Last used: ${lastUsed}\n`;
        message += `   💾 Size: ${sizeText}\n`;

        if (workspace.description) {
          message += `   📝 ${workspace.description}\n`;
        }

        message += '\n';
      });

      // Show recent workspaces if available
      const recentWorkspaces = this.contextManager.getWorkspaceHistory(userId);
      if (recentWorkspaces.length > 0) {
        message += `🕐 *Recently Used*\n`;
        recentWorkspaces.slice(0, 3).forEach(workspaceId => {
          const workspace = workspaces.find(ws => ws.id === workspaceId);
          if (workspace) {
            message += `• ${workspace.name} (\`${workspace.id}\`)\n`;
          }
        });
        message += '\n';
      }

      // Show available actions
      message += `🎮 *Workspace Actions:*\n`;
      message += `• \`/ws use <workspace-id-or-name>\` - Switch active workspace\n`;
      message += `• \`/ws info <workspace>\` - Show detailed information\n`;
      message += `• \`/ws create <name>\` - Create new workspace\n`;
      message += `• \`/ws delete <workspace>\` - Delete workspace\n`;
      message += `• \`/ws search <query>\` - Search workspaces\n\n`;

      if (activeWorkspaceId) {
        message += `🚀 *Ready to create projects in:* ${workspaces.find(ws => ws.id === activeWorkspaceId)?.name}\n`;
        message += `Use \`/create "project idea"\` to start building!`;
      } else {
        message += `💡 *Select a workspace to start creating projects*\n`;
        message += `Use \`/ws use <workspace-id>\` to set your active workspace`;
      }

      // Split message if too long (Telegram has 4096 character limit)
      if (message.length > 3800) {
        const parts = message.split('\n\n');
        let currentPart = '';

        for (const part of parts) {
          if ((currentPart + part + '\n\n').length > 3800) {
            if (currentPart) {
              await this.bot.sendMessage(chatId, currentPart, { parse_mode: 'Markdown' });
            }
            currentPart = part + '\n\n';
          } else {
            currentPart += part + '\n\n';
          }
        }

        if (currentPart) {
          await this.bot.sendMessage(chatId, currentPart, { parse_mode: 'Markdown' });
        }
      } else {
        await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
      }

    } catch (error) {
      this.logger.error('Show workspace overview failed:', error);
      await this.bot.sendMessage(chatId,
        '❌ *Failed to load workspace overview*\n\nPlease try again.',
        { parse_mode: 'Markdown' }
      );
    }
  }

  /**
   * Handle /ws use command - Switch active workspace
   */
  async useWorkspace(msg: TelegramMessage, args: string[]): Promise<void> {
    const userId = msg.from.id.toString();
    const chatId = msg.chat.id;

    try {
      if (args.length === 0) {
        const activeWorkspaceId = this.contextManager.getActiveWorkspace(userId);

        if (activeWorkspaceId) {
          const workspace = this.workspaceManager.getWorkspace(activeWorkspaceId);
          if (workspace) {
            await this.bot.sendMessage(chatId,
              `🎯 *Current Active Workspace*\n\n` +
              `*Name:* ${workspace.name}\n` +
              `*ID:* \`${workspace.id}\`\n` +
              `*Description:* ${workspace.description || 'No description'}\n` +
              `*Path:* \`${workspace.path}\`\n` +
              `*Created:* ${new Date(workspace.createdAt).toLocaleDateString()}\n` +
              `*Last Used:* ${workspace.lastUsed ? new Date(workspace.lastUsed).toLocaleDateString() : 'Never'}\n\n` +
              `Use \`/ws use <workspace>\` to switch to a different workspace.`,
              { parse_mode: 'Markdown' }
            );
            return;
          }
        }

        // Show available workspaces to use
        const workspaces = this.workspaceManager.listWorkspaces(userId);
        if (workspaces.length === 0) {
          await this.bot.sendMessage(chatId,
            `📂 *No Workspaces Available\n\nCreate one first with:* \`/ws create <name>\``,
            { parse_mode: 'Markdown' }
          );
          return;
        }

        const workspaceList = workspaces.map((ws, index) =>
          `${index + 1}. *${ws.name}* (\`${ws.id}\`)`
        ).join('\n');

        await this.bot.sendMessage(chatId,
          `📂 *Available Workspaces*\n\n${workspaceList}\n\n` +
          `*Usage:* \`/ws use <workspace-id-or-name>\`\n` +
          `*Examples:* \`/ws use ${workspaces[0].id}\` or \`/ws use ${workspaces[0].name}\``,
          { parse_mode: 'Markdown' }
        );
        return;
      }

      const workspaceIdentifier = args.join(' ');
      const workspaces = this.workspaceManager.listWorkspaces(userId);

      // Find workspace by ID or name
      let workspace = workspaces.find(ws => ws.id === workspaceIdentifier);
      if (!workspace) {
        workspace = workspaces.find(ws => ws.name.toLowerCase() === workspaceIdentifier.toLowerCase());
      }
      if (!workspace) {
        workspace = workspaces.find(ws => ws.name.toLowerCase().includes(workspaceIdentifier.toLowerCase()));
      }

      if (!workspace) {
        await this.bot.sendMessage(chatId,
          `❌ *Workspace Not Found*\n\nCouldn't find workspace: "${workspaceIdentifier}"\n\n` +
          `Use \`/ws use\` without arguments to see available workspaces.`,
          { parse_mode: 'Markdown' }
        );
        return;
      }

      // Set as active workspace
      this.contextManager.setActiveWorkspace(userId, workspace.id);

      // Show success message
      await this.bot.sendMessage(chatId,
        `✅ *Workspace Activated*\n\n` +
        `🎯 *Active Workspace:* ${workspace.name}\n` +
        `🆔 *ID:* \`${workspace.id}\`\n` +
        `📁 *Path:* \`${workspace.path}\`\n\n` +
        `🚀 *Ready to create projects!*\n` +
        `Use \`/create "your project idea"\` to start building in this workspace.`,
        { parse_mode: 'Markdown' }
      );

    } catch (error) {
      this.logger.error('Use workspace failed:', error);
      await this.bot.sendMessage(chatId,
        '❌ *Failed to switch workspace*\n\nPlease try again.',
        { parse_mode: 'Markdown' }
      );
    }
  }

  /**
   * Handle /ws status command - Show workspace context status
   */
  async showWorkspaceStatus(msg: TelegramMessage): Promise<void> {
    const userId = msg.from.id.toString();
    const chatId = msg.chat.id;

    try {
      const userSummary = this.contextManager.getUserSummary(userId);
      const workspaces = this.workspaceManager.listWorkspaces(userId);

      let message = `📊 *Workspace Status*\n\n`;

      // Active workspace
      if (userSummary.activeWorkspaceId) {
        const activeWorkspace = workspaces.find(ws => ws.id === userSummary.activeWorkspaceId);
        if (activeWorkspace) {
          message += `🎯 *Active:* ${activeWorkspace.name} (\`${activeWorkspace.id}\`)\n\n`;
        }
      } else {
        message += `⚠️ *No active workspace selected*\n\n`;
      }

      // Statistics
      message += `📈 *Statistics:*\n`;
      message += `• Total workspaces: ${userSummary.totalWorkspaces}\n`;
      message += `• Recent workspaces: ${userSummary.recentWorkspaces.length}\n`;
      message += `• Last activity: ${new Date(userSummary.lastActivity).toLocaleDateString()}\n\n`;

      // Recent workspaces
      if (userSummary.recentWorkspaces.length > 0) {
        message += `🕐 *Recent Workspaces:*\n`;
        userSummary.recentWorkspaces.forEach(workspaceId => {
          const workspace = workspaces.find(ws => ws.id === workspaceId);
          if (workspace) {
            const isActive = workspace.id === userSummary.activeWorkspaceId;
            message += `${isActive ? '🟢' : '⚪'} ${workspace.name}\n`;
          }
        });
        message += '\n';
      }

      // Quick actions
      message += `🎮 *Quick Actions:*\n`;
      message += `• \`/ws\` - Show all workspaces\n`;
      message += `• \`/ws use <workspace>\` - Switch workspace\n`;
      message += `• \`/create "idea"\` - Create project in active workspace\n`;

      if (!userSummary.activeWorkspaceId) {
        message += `\n💡 *Tip:* Select a workspace with \`/ws use <workspace>\` to start creating projects!`;
      }

      await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });

    } catch (error) {
      this.logger.error('Show workspace status failed:', error);
      await this.bot.sendMessage(chatId,
        '❌ *Failed to get workspace status*\n\nPlease try again.',
        { parse_mode: 'Markdown' }
      );
    }
  }

  /**
   * Handle workspace deletion with context cleanup
   */
  async deleteWorkspaceWithContext(msg: TelegramMessage, args: string[]): Promise<void> {
    const userId = msg.from.id.toString();
    const chatId = msg.chat.id;

    try {
      if (args.length === 0) {
        await this.bot.sendMessage(chatId,
          `❌ *Workspace Required*\n\nUsage: \`/ws delete <workspace-id-or-name>\`\n\n` +
          `Use \`/ws\` to see your available workspaces.`,
          { parse_mode: 'Markdown' }
        );
        return;
      }

      const workspaceIdentifier = args.join(' ');
      const workspaces = this.workspaceManager.listWorkspaces(userId);

      // Find workspace
      let workspace = workspaces.find(ws => ws.id === workspaceIdentifier);
      if (!workspace) {
        workspace = workspaces.find(ws => ws.name.toLowerCase() === workspaceIdentifier.toLowerCase());
      }
      if (!workspace) {
        workspace = workspaces.find(ws => ws.name.toLowerCase().includes(workspaceIdentifier.toLowerCase()));
      }

      if (!workspace) {
        await this.bot.sendMessage(chatId,
          `❌ *Workspace Not Found*\n\nCouldn't find workspace: "${workspaceIdentifier}"`,
          { parse_mode: 'Markdown' }
        );
        return;
      }

      // Check if it's the active workspace
      const isActive = this.contextManager.getActiveWorkspace(userId) === workspace.id;

      // Delete workspace
      const deleteSuccess = await this.workspaceManager.deleteWorkspace(workspace.id, userId);

      if (deleteSuccess) {
        // Clear from context
        this.contextManager.clearActiveWorkspace(userId, workspace.id);

        let message = `✅ *Workspace Deleted*\n\n` +
          `🗑️ *Deleted:* ${workspace.name}\n` +
          `🆔 *ID:* \`${workspace.id}\`\n`;

        if (isActive) {
          message += `\n⚠️ *This was your active workspace*\n\n`;

          const remainingWorkspaces = this.workspaceManager.listWorkspaces(userId);
          if (remainingWorkspaces.length > 0) {
            message += `📂 *Remaining workspaces:* ${remainingWorkspaces.length}\n`;
            message += `Use \`/ws use <workspace>\` to set a new active workspace.`;
          } else {
            message += `📂 *No remaining workspaces*\n`;
            message += `Use \`/ws create <name>\` to create a new one.`;
          }
        }

        await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
      } else {
        await this.bot.sendMessage(chatId,
          `❌ *Failed to delete workspace*\n\n"${workspace.name}" could not be deleted.`,
          { parse_mode: 'Markdown' }
        );
      }

    } catch (error) {
      this.logger.error('Delete workspace with context failed:', error);
      await this.bot.sendMessage(chatId,
        '❌ *Failed to delete workspace*\n\nPlease try again.',
        { parse_mode: 'Markdown' }
      );
    }
  }

  /**
   * Show welcome message with workspace context
   */
  async showWelcomeWithWorkspaceContext(msg: TelegramMessage): Promise<void> {
    const userId = msg.from.id.toString();
    const chatId = msg.chat.id;

    try {
      const workspaces = this.workspaceManager.listWorkspaces(userId);
      const activeWorkspaceId = this.contextManager.getActiveWorkspace(userId);

      let message = `🌙 *Welcome to Hypnos - AI-Powered Project Generator*\n\n`;

      if (activeWorkspaceId) {
        const activeWorkspace = workspaces.find(ws => ws.id === activeWorkspaceId);
        if (activeWorkspace) {
          message += `🎯 *Active Workspace:* ${activeWorkspace.name}\n`;
          message += `📁 Ready to create projects in: \`${activeWorkspace.path}\`\n\n`;
          message += `🚀 *Start creating:* \`/create "your project idea"\`\n\n`;
        }
      } else {
        message += `📂 *Workspace Status:* No active workspace selected\n\n`;

        if (workspaces.length > 0) {
          message += `You have ${workspaces.length} workspace(s). Use \`/ws use <workspace>\` to activate one.\n\n`;
        } else {
          message += `📂 *Workspace Status:* No workspaces created yet\n\n`;
          message += `Create your first workspace:\n\`/ws create <name> [description]\`\n\n`;
        }
      }

      message += `🧠 *What Hypnos can do:*\n` +
        `• Transform vague ideas into complete projects\n` +
        `• Generate code with Claude, Zlaude, GPT-4, or local models\n` +
        `• Set up development environments automatically\n` +
        `• Create full project structures with best practices\n\n` +

        `📱 *Commands:*\n` +
        `• \`/ws\` - Show workspace overview\n` +
        `• \`/create "idea"\` - Create project from idea\n` +
        `• \`/help\` - Show all commands\n` +
        `• \`/choose-llm\` - Select AI provider\n\n` +

        `🔒 *Security:* All workspaces are isolated and secure\n\n` +

        `*Ready to build something amazing? Start with \`/create "your project idea"\`!*`;

      await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });

    } catch (error) {
      this.logger.error('Show welcome with workspace context failed:', error);
      await this.bot.sendMessage(chatId,
        '🌙 *Welcome to Hypnos!*\n\nUse `/help` to see available commands.',
        { parse_mode: 'Markdown' }
      );
    }
  }

  /**
   * Format file size for display
   */
  private formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  /**
   * Get workspace context for project creation
   */
  getWorkspaceContextForCreation(userId: string): {
    workspaceId?: string;
    workspacePath?: string;
    workspaceName?: string;
    hasWorkspace: boolean;
  } {
    const activeWorkspaceId = this.contextManager.getActiveWorkspace(userId);

    if (!activeWorkspaceId) {
      return {
        hasWorkspace: false
      };
    }

    const workspace = this.workspaceManager.getWorkspace(activeWorkspaceId);
    if (!workspace) {
      return {
        hasWorkspace: false
      };
    }

    return {
      workspaceId: workspace.id,
      workspacePath: workspace.path,
      workspaceName: workspace.name,
      hasWorkspace: true
    };
  }
}