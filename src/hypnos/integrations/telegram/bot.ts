/**
 * Telegram Bot Integration for Hypnos
 *
 * Provides real Telegram bot functionality using node-telegram-bot-api
 * for remote workflow control, notifications, and user interaction.
 */

import TelegramBot from 'node-telegram-bot-api';
import { EventEmitter } from 'node:events';
import { createLogger, type Logger } from '../../utils/logger.js';
import { TelegramCommandHandler } from './commands/command-handler.js';
import { TelegramNotifier } from './notifier.js';
import type { HypnosConfig } from '../../core/config.js';

export interface TelegramMessage {
  message_id: number;
  from: {
    id: number;
    username?: string;
    first_name: string;
    last_name?: string;
    is_bot: boolean;
  };
  chat: {
    id: number;
    type: 'private' | 'group' | 'supergroup' | 'channel';
    first_name?: string;
    username?: string;
    title?: string;
  };
  text: string;
  date: number;
}

export interface TelegramConfig {
  enabled: boolean;
  botToken: string;
  webhookUrl?: string;
  allowedUsers: string[];
  adminUsers: string[];
  enableNotifications: boolean;
  notificationLevel: 'all' | 'errors' | 'completion' | 'none';
}

export class HypnosTelegramBot extends EventEmitter {
  private bot: TelegramBot;
  private logger: Logger;
  private commandHandler: TelegramCommandHandler;
  private notifier: TelegramNotifier;
  private connected: boolean = false;
  private isPolling: boolean = false;

  constructor(private config: TelegramConfig) {
    super();
    this.logger = createLogger('telegram-bot');

    if (!config.enabled || !config.botToken) {
      this.logger.warn('Telegram bot disabled or missing token');
      this.bot = new TelegramBot('', { polling: false });
      return;
    }

    // Initialize real Telegram bot
    this.bot = new TelegramBot(config.botToken, {
      polling: true,
      request: {
        timeout: 30000,
      },
    });

    // Note: commandHandler will be initialized with workspaceManager later
    this.notifier = new TelegramNotifier(this.bot, config);

    this.setupEventHandlers();
  }

  /**
   * Initialize command handler with workspace manager
   */
  initializeCommandHandler(workspaceManager: any): void {
    this.commandHandler = new TelegramCommandHandler(this.bot, this.config, workspaceManager);
  }

  /**
   * Start the Telegram bot
   */
  async start(): Promise<void> {
    if (!this.config.enabled) {
      this.logger.info('Telegram bot disabled in configuration');
      return;
    }

    try {
      // Validate bot token by getting bot info
      const botInfo = await this.bot.getMe();
      this.logger.info(`🤖 Telegram bot started: @${botInfo.username} (ID: ${botInfo.id})`);

      this.connected = true;
      this.isPolling = true;
      this.emit('connected', botInfo);

      // Send startup message to admin users
      await this.sendAdminMessage('🌙 *Hypnos daemon is now online and ready to serve!*\n\nUse /help to see available commands.');

    } catch (error) {
      this.logger.error('Failed to start Telegram bot:', error);
      this.connected = false;
      this.isPolling = false;
      this.emit('error', error);
      throw error;
    }
  }

  /**
   * Stop the Telegram bot
   */
  async stop(): Promise<void> {
    if (!this.connected) return;

    try {
      this.connected = false;
      this.isPolling = false;

      // Stop polling
      await this.bot.stopPolling();

      // Send shutdown message to admin users
      await this.sendAdminMessage('🛑 *Hypnos daemon is shutting down...*\n\nI\'ll be back online shortly!');

      this.logger.info('Telegram bot stopped');
      this.emit('disconnected');

    } catch (error) {
      this.logger.error('Error stopping Telegram bot:', error);
      this.emit('error', error);
    }
  }

  /**
   * Check if bot is connected
   */
  isConnected(): boolean {
    return this.connected && this.isPolling;
  }

  /**
   * Send notification to specific user
   */
  async notifyUser(userId: number, message: string, options?: TelegramBot.SendMessageOptions): Promise<void> {
    if (!this.connected) {
      this.logger.warn('Bot not connected, cannot send notification');
      return;
    }

    try {
      await this.bot.sendMessage(userId, message, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true,
        ...options,
      });
      this.logger.debug(`Notification sent to user ${userId}`);
    } catch (error) {
      this.logger.error(`Failed to send notification to user ${userId}:`, error);
      this.emit('notificationError', { userId, error, message });
    }
  }

  /**
   * Send notification to all admin users
   */
  async notifyAdmins(message: string, options?: TelegramBot.SendMessageOptions): Promise<void> {
    const promises = this.config.adminUsers.map(async (adminId) => {
      try {
        await this.notifyUser(Number(adminId), message, options);
      } catch (error) {
        this.logger.error(`Failed to notify admin ${adminId}:`, error);
      }
    });

    await Promise.allSettled(promises);
  }

  /**
   * Send notification about workflow start
   */
  async notifyWorkflowStarted(workflowId: string, directory: string, initiatedBy?: string): Promise<void> {
    if (!this.config.enableNotifications || this.config.notificationLevel === 'none') return;

    const message = `🚀 *Workflow Started*

📁 Directory: \`${directory}\`
🆔 ID: \`${workflowId}\`
👤 Initiated by: ${initiatedBy || 'system'}
⏰ ${new Date().toLocaleString()}

🔄 The workflow is now running. I'll notify you when it's completed or if any errors occur.`;

    await this.notifyAdmins(message);
  }

  /**
   * Send notification about workflow completion
   */
  async notifyWorkflowCompleted(workflowId: string, duration: number, result?: any): Promise<void> {
    if (!this.config.enableNotifications ||
        !['all', 'completion'].includes(this.config.notificationLevel)) return;

    const durationText = this.formatDuration(duration);
    const resultText = result ? '✅ Success' : '⚠️ No result';

    const message = `✅ *Workflow Completed*

🆔 ID: \`${workflowId}\`
⏱️ Duration: ${durationText}
📊 Result: ${resultText}
⏰ ${new Date().toLocaleString()}

💡 Use /logs to see detailed output.`;

    await this.notifyAdmins(message);
  }

  /**
   * Send notification about workflow failure
   */
  async notifyWorkflowFailed(workflowId: string, error: Error): Promise<void> {
    if (!this.config.enableNotifications ||
        !['all', 'errors'].includes(this.config.notificationLevel)) return;

    const message = `❌ *Workflow Failed*

🆔 ID: \`${workflowId}\`
🚫 Error: \`${error.message}\`
⏰ ${new Date().toLocaleString()}

🔍 Check logs for more details: /logs 100`;

    await this.notifyAdmins(message);
  }

  /**
   * Send status report
   */
  async sendStatusReport(status: any): Promise<void> {
    const uptimeText = this.formatDuration(status.uptime);
    const statusEmoji = status.running ? '🟢' : '🔴';

    const message = `📊 *Hypnos Status Report*

🌙 Status: ${statusEmoji} ${status.running ? 'Online' : 'Offline'}
⏰ Uptime: ${uptimeText}
🚀 Active Workflows: ${status.activeWorkflows}
✅ Completed Today: ${status.completedWorkflows}
❌ Failed Today: ${status.failedWorkflows}

🔗 Services:
📱 Telegram: ${status.telegramConnected ? '🟢' : '🔴'}
🌐 Web Server: ${status.webServerRunning ? '🟢' : '🔴'}
⏰ Scheduler: ${status.schedulerRunning ? '🟢' : '🔴'}

🕐 Last Activity: ${new Date(status.lastActivity).toLocaleString()}`;

    await this.notifyAdmins(message);
  }

  /**
   * Send system alert for critical events
   */
  async notifySystemAlert(alert: {
    type: 'error' | 'warning' | 'info';
    title: string;
    message: string;
    details?: string;
  }): Promise<void> {
    const alertEmoji = {
      error: '🚨',
      warning: '⚠️',
      info: 'ℹ️'
    }[alert.type];

    let message = `${alertEmoji} *${alert.title}*

${alert.message}`;

    if (alert.details) {
      message += `\n\n📋 *Details:* ${alert.details}`;
    }

    message += `\n\n⏰ *Time:* ${new Date().toLocaleString()}`;

    await this.notifyAdmins(message, {
      disable_notification: alert.type === 'info'
    });
  }

  /**
   * Send message to admin users
   */
  private async sendAdminMessage(message: string): Promise<void> {
    await this.notifyAdmins(message);
  }

  /**
   * Setup event handlers for bot messages
   */
  private setupEventHandlers(): void {
    // Handle incoming messages
    this.bot.on('message', async (msg: TelegramMessage) => {
      try {
        // Check if user is allowed
        if (!this.isAllowedUser(msg.from.id.toString())) {
          this.logger.warn(`Unauthorized user attempted to use bot: ${msg.from.id} (${msg.from.username})`);
          await this.bot.sendMessage(msg.chat.id, '🚫 You are not authorized to use this bot.');
          return;
        }

        // Ignore bot messages
        if (msg.from.is_bot) {
          return;
        }

        this.logger.debug(`Received message from ${msg.from.username}: ${msg.text}`);
        this.emit('message', msg);

        // Handle commands
        if (this.commandHandler) {
          await this.commandHandler.handleMessage(msg);
        } else {
          this.logger.warn('Command handler not initialized');
          await this.bot.sendMessage(msg.chat.id, '⚠️ Bot is still initializing. Please try again in a moment.');
        }

      } catch (error) {
        this.logger.error('Error handling message:', error);
        try {
          await this.bot.sendMessage(msg.chat.id, '❌ An error occurred while processing your message.');
        } catch (sendError) {
          this.logger.error('Failed to send error message:', sendError);
        }
      }
    });

    // Handle polling errors
    this.bot.on('polling_error', (error: Error) => {
      this.logger.error('Telegram polling error:', error);
      this.connected = false;
      this.isPolling = false;
      this.emit('error', error);
    });

    // Handle webhook errors (if webhook is used)
    this.bot.on('webhook_error', (error: Error) => {
      this.logger.error('Telegram webhook error:', error);
      this.emit('error', error);
    });

    // Handle general bot errors
    this.bot.on('error', (error: Error) => {
      this.logger.error('Telegram bot error:', error);
      this.emit('error', error);
    });

    // Handle successful poll
    this.bot.on('successful_poll', () => {
      if (!this.isPolling) {
        this.isPolling = true;
        this.logger.debug('Telegram polling resumed');
      }
    });

    // Handle disconnect
    this.bot.on('disconnect', () => {
      this.connected = false;
      this.isPolling = false;
      this.logger.warn('Telegram bot disconnected');
      this.emit('disconnected');
    });

    // Handle connected
    this.bot.on('connected', () => {
      this.connected = true;
      this.logger.debug('Telegram bot connected');
    });
  }

  /**
   * Check if user is allowed to use the bot
   */
  private isAllowedUser(userId: string): boolean {
    return this.config.allowedUsers.includes(userId) || this.config.adminUsers.includes(userId);
  }

  /**
   * Check if user is an admin
   */
  isAdmin(userId: string): boolean {
    return this.config.adminUsers.includes(userId);
  }

  /**
   * Get bot instance for advanced usage
   */
  getBot(): TelegramBot {
    return this.bot;
  }

  /**
   * Get command handler
   */
  getCommandHandler(): TelegramCommandHandler {
    return this.commandHandler;
  }

  /**
   * Get notifier
   */
  getNotifier(): TelegramNotifier {
    return this.notifier;
  }

  /**
   * Format duration in human-readable format
   */
  private formatDuration(milliseconds: number): string {
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  }
}

// Export type for external use
export type TelegramBotInstance = HypnosTelegramBot;