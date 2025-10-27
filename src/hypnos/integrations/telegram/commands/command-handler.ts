/**
 * Telegram Command Handler for Hypnos
 *
 * Handles all Telegram bot commands for workflow control,
 * status checking, and daemon management with workspace support.
 */

import TelegramBot from 'node-telegram-bot-api';
import type { TelegramMessage, TelegramConfig } from '../bot.js';
import { createLogger, type Logger } from '../../../utils/logger.js';
import { TelegramCommands } from './commands.js';
import { WorkspaceCommands } from './workspace-commands.js';
import { WorkspaceManager } from '../../../core/workspace-manager.js';

export class TelegramCommandHandler {
  private logger: Logger;
  private commands: TelegramCommands;
  private workspaceCommands: WorkspaceCommands;

  constructor(
    private bot: TelegramBot,
    private config: TelegramConfig,
    workspaceManager: WorkspaceManager
  ) {
    this.logger = createLogger('telegram-commands');
    this.commands = new TelegramCommands(this.bot, this.config);
    this.workspaceCommands = new WorkspaceCommands(this.bot, this.config, workspaceManager);
  }

  /**
   * Handle incoming message and route to appropriate command
   */
  async handleMessage(msg: TelegramMessage): Promise<void> {
    const text = msg.text.trim();
    const userId = msg.from.id.toString();
    const isAdmin = this.config.adminUsers.includes(userId);
    const isAllowedUser = this.config.allowedUsers.includes(userId) || isAdmin;

    // Handle commands
    if (text.startsWith('/')) {
      await this.handleCommand(msg, text, isAdmin, isAllowedUser);
      return;
    }

    // Handle non-command messages (workflow execution)
    if (isAllowedUser) {
      await this.handleTextCommand(msg, text);
    }
  }

  /**
   * Handle slash commands
   */
  private async handleCommand(
    msg: TelegramMessage,
    command: string,
    isAdmin: boolean,
    isAllowedUser: boolean
  ): Promise<void> {
    const [cmd, ...args] = command.split(' ');
    const userId = msg.from.id.toString();

    // Check if user is allowed for non-admin commands
    if (!isAllowedUser) {
      await this.bot.sendMessage(msg.chat.id, '🚫 You are not authorized to use this bot.');
      return;
    }

    this.logger.info(`Executing command ${cmd} for user ${msg.from.username} (${userId})`);

    try {
      switch (cmd) {
        case '/start':
          await this.commands.start(msg);
          break;

        case '/help':
          await this.commands.help(msg, isAdmin);
          break;

        case '/status':
          await this.commands.status(msg);
          break;

        case '/ping':
          await this.commands.ping(msg);
          break;

        case '/restart':
          await this.commands.restart(msg);
          break;

        case '/logs':
          await this.commands.logs(msg, args);
          break;

        case '/config':
          await this.commands.config(msg, args);
          break;

        case '/workspace':
        case '/ws':
          await this.workspaceCommands.workspace(msg, args);
          break;

        default:
          await this.commands.unknownCommand(msg, cmd);
      }
    } catch (error) {
      this.logger.error(`Error executing command ${cmd}:`, error);
      await this.bot.sendMessage(
        msg.chat.id,
        `❌ Error executing command: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Handle non-command text (natural workflow execution)
   */
  private async handleTextCommand(msg: TelegramMessage, text: string): Promise<void> {
    try {
      await this.bot.sendMessage(
        msg.chat.id,
        `💡 *Phase 1 Features*\n\n` +
        `Currently implemented commands:\n` +
        `/start - Welcome message\n` +
        `/help - Show all commands\n` +
        `/status - Check daemon status\n` +
        `/ping - Test bot response\n` +
        `/workspace - Workspace management commands\n` +
        `${this.config.adminUsers.includes(msg.from.id.toString()) ? '/restart - Restart daemon\n/logs - View logs\n/config get - View config\n' : ''}\n\n` +
        `🎯 *Workspace Management:*\n` +
        `/workspace create <name> - Create new workspace\n` +
        `/workspace list - List your workspaces\n` +
        `/workspace info <name> - Show workspace details\n` +
        `/workspace delete <name> - Delete workspace\n\n` +
        `🔒 *Security:* All workspaces are isolated in ~/.hypnos/workspaces/\n\n` +
        `🎯 *Workflow execution* will be available in Phase 2.\n\n` +
        `Stay tuned for more features!`,
        { parse_mode: 'Markdown' }
      );
    } catch (error) {
      this.logger.error('Failed to send text command response:', error);
    }
  }
}