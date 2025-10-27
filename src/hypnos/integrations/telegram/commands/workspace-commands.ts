/**
 * Workspace Management Commands for Telegram Bot
 *
 * Provides workspace creation, listing, deletion, and management commands
 * for secure workflow execution within isolated environments.
 */

import TelegramBot from 'node-telegram-bot-api';
import type { TelegramMessage, TelegramConfig } from '../bot.js';
import { createLogger, type Logger } from '../../../utils/logger.js';
import { WorkspaceManager } from '../../../core/workspace-manager.js';
import type { CreateWorkspaceOptions } from '../../../core/workspace-manager.js';

export class WorkspaceCommands {
  private logger: Logger;
  private workspaceManager: WorkspaceManager;

  constructor(
    private bot: TelegramBot,
    private config: TelegramConfig,
    workspaceManager: WorkspaceManager
  ) {
    this.logger = createLogger('workspace-commands');
    this.workspaceManager = workspaceManager;
  }

  /**
   * /workspace - Main workspace command router
   */
  async workspace(msg: TelegramMessage, args: string[]): Promise<void> {
    const userId = msg.from.id.toString();

    if (args.length === 0) {
      await this.showWorkspaceHelp(msg);
      return;
    }

    const action = args[0].toLowerCase();
    const actionArgs = args.slice(1);

    try {
      switch (action) {
        case 'create':
          await this.createWorkspace(msg, actionArgs);
          break;

        case 'list':
          await this.listWorkspaces(msg, actionArgs);
          break;

        case 'delete':
          await this.deleteWorkspace(msg, actionArgs);
          break;

        case 'info':
          await this.showWorkspaceInfo(msg, actionArgs);
          break;

        case 'search':
          await this.searchWorkspaces(msg, actionArgs);
          break;

        case 'stats':
          await this.showWorkspaceStats(msg);
          break;

        default:
          await this.showWorkspaceHelp(msg, `Unknown action: ${action}`);
      }
    } catch (error) {
      this.logger.error(`Error in workspace command ${action}:`, error);
      await this.bot.sendMessage(msg.chat.id, `❌ Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Create a new workspace
   */
  private async createWorkspace(msg: TelegramMessage, args: string[]): Promise<void> {
    const userId = msg.from.id.toString();

    if (args.length === 0) {
      await this.bot.sendMessage(
        msg.chat.id,
        `❌ Usage: /workspace create <name> [description]\n\n` +
        `Example: /workspace create my-project "A new web application project"`
      );
      return;
    }

    const name = args[0];
    const description = args.slice(1).join(' ') || undefined;

    try {
      // Check if user has reached workspace limit
      const userWorkspaces = this.workspaceManager.listWorkspaces(userId);
      const maxWorkspaces = 10; // This could be configurable

      if (userWorkspaces.length >= maxWorkspaces) {
        await this.bot.sendMessage(
          msg.chat.id,
          `❌ You've reached the maximum number of workspaces (${maxWorkspaces}).\n\n` +
          `Delete an existing workspace with:\n` +
          `/workspace delete <name>`
        );
        return;
      }

      // Create the workspace
      const workspace = await this.workspaceManager.createWorkspace({
        name,
        description,
        owner: userId,
      });

      const message = `✅ *Workspace Created Successfully*

📁 *Name:* \`${workspace.name}\`
🆔 *ID:* \`${workspace.id}\`
👤 *Owner:* ${msg.from.first_name}
📅 *Created:* ${new Date(workspace.createdAt).toLocaleString()}
📂 *Path:* \`${workspace.path}\`

${description ? `📝 *Description:* ${description}\n` : ''}
💡 *Next Steps:*
• Use workspace for secure workflow execution
• All files are isolated in this workspace
• You can manage files via future commands

🔒 *Security:* This workspace is isolated and only accessible by you.`;

      await this.bot.sendMessage(msg.chat.id, message, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true
      });

    } catch (error) {
      let errorMessage = 'Failed to create workspace';
      if (error instanceof Error) {
        if (error.message.includes('already exists')) {
          errorMessage = '❌ Workspace with this name already exists. Try a different name.';
        } else if (error.message.includes('Invalid workspace name')) {
          errorMessage = '❌ Invalid workspace name. Use letters, numbers, hyphens, and underscores only (max 50 characters).';
        } else {
          errorMessage = `❌ ${error.message}`;
        }
      }

      await this.bot.sendMessage(msg.chat.id, errorMessage);
    }
  }

  /**
   * List user's workspaces
   */
  private async listWorkspaces(msg: TelegramMessage, args: string[]): Promise<void> {
    const userId = msg.from.id.toString();
    const showAll = args.includes('--all');

    try {
      const workspaces = this.workspaceManager.listWorkspaces(userId);

      if (workspaces.length === 0) {
        await this.bot.sendMessage(
          msg.chat.id,
          `📂 *No Workspaces Found*\n\n` +
          `Create your first workspace with:\n` +
          `/workspace create <name> [description]`
        );
        return;
      }

      let message = `📂 *Your Workspaces* (${workspaces.length}/${10})\n\n`;

      // Limit display to first 10 unless --all is specified
      const displayWorkspaces = showAll ? workspaces : workspaces.slice(0, 10);

      for (const [index, workspace] of displayWorkspaces.entries()) {
        const lastUsed = workspace.lastUsed
          ? new Date(workspace.lastUsed).toLocaleDateString()
          : 'Never';

        const sizeText = this.formatFileSize(workspace.size);
        const statusEmoji = workspace.isActive ? '🟢' : '🔴';

        message += `${statusEmoji} *${index + 1}. ${workspace.name}*\n`;
        message += `   🆔 \`${workspace.id}\`\n`;
        message += `   📅 Created: ${new Date(workspace.createdAt).toLocaleDateString()}\n`;
        message += `   🕐 Last Used: ${lastUsed}\n`;
        message += `   💾 Size: ${sizeText} (${workspace.fileCount} files)\n`;

        if (workspace.description) {
          message += `   📝 ${workspace.description}\n`;
        }

        message += '\n';
      }

      if (!showAll && workspaces.length > 10) {
        message += `... and ${workspaces.length - 10} more workspaces.\n`;
        message += `Use \`/workspace list --all\` to see all.\n\n`;
      }

      message += `🔧 *Workspace Commands:*\n`;
      message += `• \`/workspace info <name>\` - Show details\n`;
      message += `• \`/workspace delete <name>\` - Delete workspace\n`;
      message += `• \`/workspace search <query>\` - Search workspaces`;

      await this.bot.sendMessage(msg.chat.id, message, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true
      });

    } catch (error) {
      this.logger.error('Failed to list workspaces:', error);
      await this.bot.sendMessage(msg.chat.id, '❌ Failed to list workspaces. Please try again.');
    }
  }

  /**
   * Delete a workspace
   */
  private async deleteWorkspace(msg: TelegramMessage, args: string[]): Promise<void> {
    const userId = msg.from.id.toString();

    if (args.length === 0) {
      await this.bot.sendMessage(
        msg.chat.id,
        `❌ Usage: /workspace delete <workspace-name-or-id>\n\n` +
        `⚠️ *This will permanently delete all files in the workspace!*\n\n` +
        `Example: /workspace delete my-project`
      );
      return;
    }

    const workspaceIdentifier = args[0];
    const workspace = this.findWorkspace(workspaceIdentifier, userId);

    if (!workspace) {
      await this.bot.sendMessage(
        msg.chat.id,
        `❌ Workspace not found: "${workspaceIdentifier}"\n\n` +
        `Check your workspaces with:\n` +
        `/workspace list`
      );
      return;
    }

    try {
      // Send confirmation message with inline keyboard (if supported)
      const message = `⚠️ *Delete Workspace Confirmation*\n\n` +
        `Are you sure you want to delete this workspace?\n\n` +
        `📁 *Name:* \`${workspace.name}\`\n` +
        `🆔 *ID:* \`${workspace.id}\`\n` +
        `📂 *Path:* \`${workspace.path}\`\n` +
        `💾 *Size:* ${this.formatFileSize(workspace.size)}\n\n` +
        `⚠️ *This action cannot be undone!*\n\n` +
        `Reply with:\n` +
        `• \`confirm delete ${workspace.name}\` to confirm\n` +
        `• \`cancel\` to abort`;

      await this.bot.sendMessage(msg.chat.id, message, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true
      });

      // In a real implementation, you'd set up a listener for the confirmation
      // For now, we'll provide instructions

    } catch (error) {
      this.logger.error('Failed to initiate workspace deletion:', error);
      await this.bot.sendMessage(msg.chat.id, '❌ Failed to delete workspace. Please try again.');
    }
  }

  /**
   * Show workspace information
   */
  private async showWorkspaceInfo(msg: TelegramMessage, args: string[]): Promise<void> {
    const userId = msg.from.id.toString();

    if (args.length === 0) {
      await this.bot.sendMessage(
        msg.chat.id,
        `❌ Usage: /workspace info <workspace-name-or-id>\n\n` +
        `Example: /workspace info my-project`
      );
      return;
    }

    const workspaceIdentifier = args[0];
    const workspace = this.findWorkspace(workspaceIdentifier, userId);

    if (!workspace) {
      await this.bot.sendMessage(
        msg.chat.id,
        `❌ Workspace not found: "${workspaceIdentifier}"\n\n` +
        `Check your workspaces with:\n` +
        `/workspace list`
      );
      return;
    }

    try {
      // Update workspace usage statistics
      await this.workspaceManager.updateWorkspaceUsage(workspace.id);

      const message = `📊 *Workspace Information*

📁 *Name:* \`${workspace.name}\`
🆔 *ID:* \`${workspace.id}\`
👤 *Owner:* ${msg.from.first_name}
📅 *Created:* ${new Date(workspace.createdAt).toLocaleString()}
🕐 *Last Used:* ${workspace.lastUsed ? new Date(workspace.lastUsed).toLocaleString() : 'Never'}
📂 *Path:* \`${workspace.path}\`

💾 *Statistics:*
• Size: ${this.formatFileSize(workspace.size)}
• Files: ${workspace.fileCount}
• Status: ${workspace.isActive ? '🟢 Active' : '🔴 Inactive'}

${workspace.description ? `📝 *Description:* ${workspace.description}\n` : ''}
${workspace.tags.length > 0 ? `🏷️ *Tags:* ${workspace.tags.join(', ')}\n` : ''}

🔒 *Security:* Isolated workspace with restricted access

💡 *Usage:* This workspace is ready for secure workflow execution.`;

      await this.bot.sendMessage(msg.chat.id, message, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true
      });

    } catch (error) {
      this.logger.error('Failed to show workspace info:', error);
      await this.bot.sendMessage(msg.chat.id, '❌ Failed to get workspace information.');
    }
  }

  /**
   * Search workspaces
   */
  private async searchWorkspaces(msg: TelegramMessage, args: string[]): Promise<void> {
    const userId = msg.from.id.toString();

    if (args.length === 0) {
      await this.bot.sendMessage(
        msg.chat.id,
        `❌ Usage: /workspace search <query>\n\n` +
        `Searches workspace names, descriptions, and tags.\n\n` +
        `Example: /workspace search web`
      );
      return;
    }

    const query = args.join(' ');

    try {
      const results = this.workspaceManager.searchWorkspaces(query, userId);

      if (results.length === 0) {
        await this.bot.sendMessage(
          msg.chat.id,
          `🔍 *No Results Found*\n\n` +
          `No workspaces found matching: "${query}"`
        );
        return;
      }

      let message = `🔍 *Search Results for "${query}"*\n\n`;
      message += `Found ${results.length} workspace(s):\n\n`;

      for (const workspace of results) {
        const lastUsed = workspace.lastUsed
          ? new Date(workspace.lastUsed).toLocaleDateString()
          : 'Never';

        message += `📁 *${workspace.name}*\n`;
        message += `   🆔 \`${workspace.id}\`\n`;
        message += `   🕐 Last Used: ${lastUsed}\n`;

        if (workspace.description) {
          message += `   📝 ${workspace.description}\n`;
        }

        message += '\n';
      }

      await this.bot.sendMessage(msg.chat.id, message, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true
      });

    } catch (error) {
      this.logger.error('Failed to search workspaces:', error);
      await this.bot.sendMessage(msg.chat.id, '❌ Failed to search workspaces.');
    }
  }

  /**
   * Show workspace statistics
   */
  private async showWorkspaceStats(msg: TelegramMessage): Promise<void> {
    const userId = msg.from.id.toString();

    try {
      const stats = this.workspaceManager.getStats(userId);
      const workspaces = this.workspaceManager.listWorkspaces(userId);

      const message = `📊 *Your Workspace Statistics*

📂 *Total Workspaces:* ${stats.totalWorkspaces}/10
🟢 *Active Workspaces:* ${stats.activeWorkspaces}
💾 *Total Storage Used:* ${this.formatFileSize(stats.totalSize)}
📄 *Total Files:* ${stats.totalFiles}
📈 *Average Size:* ${this.formatFileSize(stats.averageSize)}

💡 *Tips:*
• Create workspaces for project isolation
• Use descriptive names for better organization
• Workspaces are automatically secured and isolated`;

      await this.bot.sendMessage(msg.chat.id, message, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true
      });

    } catch (error) {
      this.logger.error('Failed to show workspace stats:', error);
      await this.bot.sendMessage(msg.chat.id, '❌ Failed to get workspace statistics.');
    }
  }

  /**
   * Show workspace help
   */
  private async showWorkspaceHelp(msg: TelegramMessage, error?: string): Promise<void> {
    let message = `📂 *Workspace Management Commands*\n\n`;

    if (error) {
      message += `❌ ${error}\n\n`;
    }

    message += `🔧 *Available Commands:*\n\n`;

    message += `• \`/workspace create <name> [description]\`\n`;
    message += `  Create a new isolated workspace\n\n`;

    message += `• \`/workspace list [--all]\`\n`;
    message += `  List your workspaces (first 10, or all with --all)\n\n`;

    message += `• \`/workspace info <name-or-id>\`\n`;
    message += `  Show detailed workspace information\n\n`;

    message += `• \`/workspace delete <name-or-id>\`\n`;
    message += `  Delete a workspace (requires confirmation)\n\n`;

    message += `• \`/workspace search <query>\`\n`;
    message += `  Search workspaces by name, description, or tags\n\n`;

    message += `• \`/workspace stats\`\n`;
    message += `  Show your workspace usage statistics\n\n`;

    message += `🔒 *Security Features:*\n`;
    message += `• All workspaces are isolated in ~/.hypnos/workspaces/\n`;
    message += `• Only you can access your workspaces\n`;
    message += `• File type restrictions for security\n`;
    message += `• Automatic cleanup of old workspaces`;

    await this.bot.sendMessage(msg.chat.id, message, {
      parse_mode: 'Markdown',
      disable_web_page_preview: true
    });
  }

  /**
   * Find workspace by name or ID
   */
  private findWorkspace(identifier: string, userId: string) {
    // Try to find by ID first
    let workspace = this.workspaceManager.getWorkspace(identifier);

    // If not found, try by name
    if (!workspace) {
      workspace = this.workspaceManager.getWorkspaceByName(identifier, userId);
    }

    return workspace;
  }

  /**
   * Format file size in human readable format
   */
  private formatFileSize(bytes: number): string {
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;

    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }

    return `${size.toFixed(1)} ${units[unitIndex]}`;
  }
}