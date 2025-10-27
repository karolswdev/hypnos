/**
 * Telegram Notification System for Hypnos
 *
 * Handles sending notifications for various daemon events,
 * workflow progress, and system status updates.
 */

import TelegramBot from 'node-telegram-bot-api';
import type { TelegramConfig } from '../bot.js';
import { createLogger, type Logger } from '../../../utils/logger.js';

export interface NotificationOptions {
  parse_mode?: 'Markdown' | 'HTML';
  disable_web_page_preview?: boolean;
  disable_notification?: boolean;
  reply_to_message_id?: number;
}

export class TelegramNotifier {
  private logger: Logger;

  constructor(
    private bot: TelegramBot,
    private config: TelegramConfig
  ) {
    this.logger = createLogger('telegram-notifier');
  }

  /**
   * Send a notification to all admin users
   */
  async notifyAdmins(message: string, options?: NotificationOptions): Promise<void> {
    const failedNotifications: string[] = [];

    for (const adminId of this.config.adminUsers) {
      try {
        await this.bot.sendMessage(Number(adminId), message, {
          parse_mode: 'Markdown',
          disable_web_page_preview: true,
          ...options,
        });
        this.logger.debug(`Notification sent to admin ${adminId}`);
      } catch (error) {
        failedNotifications.push(adminId);
        this.logger.error(`Failed to send notification to admin ${adminId}:`, error);
      }
    }

    if (failedNotifications.length > 0) {
      this.logger.warn(`Failed to send notifications to admins: ${failedNotifications.join(', ')}`);
    }
  }

  /**
   * Send notification to specific user
   */
  async notifyUser(userId: number, message: string, options?: NotificationOptions): Promise<boolean> {
    try {
      await this.bot.sendMessage(userId, message, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true,
        ...options,
      });
      this.logger.debug(`Notification sent to user ${userId}`);
      return true;
    } catch (error) {
      this.logger.error(`Failed to send notification to user ${userId}:`, error);
      return false;
    }
  }

  /**
   * Send workflow started notification
   */
  async notifyWorkflowStarted(data: {
    workflowId: string;
    directory: string;
    initiatedBy?: string;
    chatId?: number;
  }): Promise<void> {
    if (!this.shouldNotify('workflow_started')) return;

    const message = `🚀 *Workflow Started*

📁 *Directory:* \`${data.directory}\`
🆔 *Workflow ID:* \`${data.workflowId}\`
👤 *Initiated by:* ${data.initiatedBy || 'system'}
⏰ *Started:* ${new Date().toLocaleString()}

🔄 The workflow is now executing. I'll notify you upon completion or if any errors occur.`;

    await this.notifyAdmins(message);

    // Also send to the chat that initiated it
    if (data.chatId) {
      await this.notifyUser(data.chatId, message);
    }
  }

  /**
   * Send workflow completed notification
   */
  async notifyWorkflowCompleted(data: {
    workflowId: string;
    directory: string;
    duration: number;
    result?: any;
    chatId?: number;
  }): Promise<void> {
    if (!this.shouldNotify('workflow_completed')) return;

    const durationText = this.formatDuration(data.duration);
    const resultText = data.result ? '✅ Success' : '⚠️ No result';

    const message = `✅ *Workflow Completed*

🆔 *Workflow ID:* \`${data.workflowId}\`
📁 *Directory:* \`${data.directory}\`
⏱️ *Duration:* ${durationText}
📊 *Result:* ${resultText}
⏰ *Completed:* ${new Date().toLocaleString()}

💡 Use /logs to see detailed output.`;

    await this.notifyAdmins(message);

    if (data.chatId) {
      await this.notifyUser(data.chatId, message);
    }
  }

  /**
   * Send workflow failed notification
   */
  async notifyWorkflowFailed(data: {
    workflowId: string;
    directory: string;
    error: Error;
    duration?: number;
    chatId?: number;
  }): Promise<void> {
    if (!this.shouldNotify('workflow_failed')) return;

    const durationText = data.duration ? this.formatDuration(data.duration) : 'N/A';
    const errorMessage = data.error.message || 'Unknown error';

    const message = `❌ *Workflow Failed*

🆔 *Workflow ID:* \`${data.workflowId}\`
📁 *Directory:* \`${data.directory}\`
⏱️ *Duration:* ${durationText}
🚫 *Error:* \`${errorMessage}\`
⏰ *Failed:* ${new Date().toLocaleString()}

🔍 Check logs for more details: /logs 100`;

    await this.notifyAdmins(message);

    if (data.chatId) {
      await this.notifyUser(data.chatId, message);
    }
  }

  /**
   * Send daemon status update
   */
  async notifyStatusUpdate(status: {
    uptime: number;
    running: boolean;
    activeWorkflows: number;
    completedWorkflows: number;
    failedWorkflows: number;
    telegramConnected: boolean;
    webServerRunning: boolean;
    schedulerRunning: boolean;
    memoryUsage?: number;
    cpuUsage?: number;
  }): Promise<void> {
    const uptimeText = this.formatDuration(status.uptime);
    const statusEmoji = status.running ? '🟢' : '🔴';

    const message = `📊 *Hypnos Status Report*

🌙 *Status:* ${statusEmoji} ${status.running ? 'Online' : 'Offline'}
⏰ *Uptime:* ${uptimeText}
🚀 *Active Workflows:* ${status.activeWorkflows}
✅ *Completed Today:* ${status.completedWorkflows}
❌ *Failed Today:* ${status.failedWorkflows}

🔗 *Services:*
📱 Telegram: ${status.telegramConnected ? '🟢' : '🔴'}
🌐 Web Server: ${status.webServerRunning ? '🟢' : '🔴'}
⏰ Scheduler: ${status.schedulerRunning ? '🟢' : '🔴'}

${status.memoryUsage ? `💾 *Memory Usage:* ${status.memoryUsage} MB\n` : ''}
${status.cpuUsage ? `🖥️ *CPU Usage:* ${status.cpuUsage}%\n` : ''}
🕐 *Last Update:* ${new Date().toLocaleString()}`;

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
   * Send scheduled task notification
   */
  async notifyScheduledTask(data: {
    taskId: string;
    schedule: string;
    directory: string;
    status: 'started' | 'completed' | 'failed';
    result?: any;
    error?: Error;
  }): Promise<void> {
    const statusEmoji = {
      started: '🚀',
      completed: '✅',
      failed: '❌'
    }[data.status];

    let message = `${statusEmoji} *Scheduled Task ${data.status.charAt(0).toUpperCase() + data.status.slice(1)}*

📅 *Schedule:* \`${data.schedule}\`
🆔 *Task ID:* \`${data.taskId}\`
📁 *Directory:* \`${data.directory}\`
⏰ *Time:* ${new Date().toLocaleString()}`;

    if (data.result) {
      message += `\n📊 *Result:* Success`;
    }

    if (data.error) {
      message += `\n🚫 *Error:* \`${data.error.message}\``;
    }

    await this.notifyAdmins(message);
  }

  /**
   * Send welcome message to new user
   */
  async notifyWelcomeUser(userId: number, username: string, isAdmin: boolean): Promise<void> {
    const roleText = isAdmin ? '👑 Admin' : '👤 User';
    const welcomeMessage = `🌙 *Welcome to Hypnos, ${username}!*

You've been granted ${roleText} access to the workflow automation daemon.

🚀 *Quick Start:*
• /help - See all available commands
• /status - Check daemon status
• /ping - Test bot response time

💡 *Tip:* You can control Hypnos from anywhere using Telegram!

${isAdmin ? '\n🔐 As an admin, you have access to additional management commands.' : ''}`;

    await this.notifyUser(userId, welcomeMessage);
  }

  /**
   * Check if notification should be sent based on settings
   */
  private shouldNotify(eventType: string): boolean {
    if (!this.config.enableNotifications) return false;
    if (this.config.notificationLevel === 'none') return false;

    switch (eventType) {
      case 'workflow_started':
        return this.config.notificationLevel === 'all';
      case 'workflow_completed':
        return ['all', 'completion'].includes(this.config.notificationLevel);
      case 'workflow_failed':
        return ['all', 'errors'].includes(this.config.notificationLevel);
      default:
        return this.config.notificationLevel === 'all';
    }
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