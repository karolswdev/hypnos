/**
 * Telegram Bot Commands Implementation
 *
 * Implements all available Telegram bot commands for Hypnos daemon control.
 */

import TelegramBot from 'node-telegram-bot-api';
import type { TelegramMessage, TelegramConfig } from '../bot.js';
import { createLogger, type Logger } from '../../../utils/logger.js';

export class TelegramCommands {
  private logger: Logger;

  constructor(
    private bot: TelegramBot,
    private config: TelegramConfig
  ) {
    this.logger = createLogger('telegram-commands');
  }

  /**
   * /start - Initialize conversation
   */
  async start(msg: TelegramMessage): Promise<void> {
    const isAdmin = this.config.adminUsers.includes(msg.from.id.toString());
    const roleText = isAdmin ? '👑 Admin' : '👤 User';

    const welcomeMessage = `🌙 *Welcome to Hypnos - Your Workflow Automation Daemon!*

I'm here to help you manage and execute workflows remotely through Telegram.

🚀 *Quick Start:*
• /help - Show all available commands
• /status - Check daemon status
• /ping - Test bot response time

📱 *Your Role:* ${roleText}

💡 *Tip:* You can control Hypnos from anywhere using these commands!

${isAdmin ? '\n🔐 As an admin, you have access to additional management commands.' : ''}`;

    try {
      await this.bot.sendMessage(msg.chat.id, welcomeMessage, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true
      });
    } catch (error) {
      this.logger.error('Failed to send start message:', error);
      throw error;
    }
  }

  /**
   * /help - Show help information
   */
  async help(msg: TelegramMessage, isAdmin: boolean): Promise<void> {
    const userCommands = `👤 *Basic Commands:*
/start - Show welcome message
/help - Show this help message
/status - Check daemon status
/ping - Check bot response time

📂 *Workspace Management:*
/workspaces - Show complete workspace overview
/workspace create <name> [desc] - Create new workspace
/workspace list - List your workspaces
/workspace info <name> - Show workspace details
/workspace delete <name> - Delete workspace
/workspace search <query> - Search workspaces
/workspace stats - Show workspace statistics
/workspace use <name> - Switch active workspace
/workspace status - Show workspace context status
/ws - Alias for /workspace commands

🧠 *Intelligent Project Creation (Phase 2):*
/create "idea description" - Create project from vague idea
/specify <workspace> - Interactive requirement gathering
/choose-llm [provider] - Select AI provider for generation
/enhance <workspace> <feature> - Add features to existing project

🎭 *Persona & Team Management:*
/personas - Show all available personas
/persona use <name> - Set active persona for projects
/teams - Show all available teams
/team use <name> - Set active team for projects`;

    const adminCommands = `\n\n👑 *Admin Commands:*
/restart - Restart daemon
/logs [lines] - View recent logs
/config get - View configuration`;

    let helpMessage = userCommands;
    if (isAdmin) {
      helpMessage += adminCommands;
    }

    helpMessage += `\n\n🔒 *Security:* All workspaces are isolated in ~/.hypnos/workspaces/ with path traversal protection and user-based access control.

🎯 *Examples:*
• /ws use my-projects - Switch to a workspace
• /persona use sarah - Switch to UI/UX designer persona
• /team use mobile - Switch to mobile development team
• /create "a todo app with user authentication and dark mode"
• /create "weather dashboard using React and TypeScript"
• /enhance my-project "add user login system"
• /choose-llm claude-sonnet

🚀 *Phase 2 Features:* AI-powered workspace generation with multi-LLM and persona support!`;

    try {
      await this.bot.sendMessage(msg.chat.id, helpMessage, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true
      });
    } catch (error) {
      this.logger.error('Failed to send help message:', error);
      throw error;
    }
  }

  /**
   * /status - Show daemon status
   */
  async status(msg: TelegramMessage): Promise<void> {
    // Get mock status for now - this will be connected to real daemon status later
    const statusMessage = `📊 *Hypnos Daemon Status*

🌙 *Status:* 🟢 Online
⏰ *Uptime:* ${this.getMockUptime()}
🚀 *Active Workflows:* 0
✅ *Completed Today:* 0
❌ *Failed Today:* 0
📱 *Telegram:* 🟢 Connected
🌐 *Web Server:* 🟢 Running (http://localhost:3000)
⏰ *Scheduler:* 🔴 Not yet implemented
💾 *Memory Usage:* ~50 MB

🔗 *Phase:* Currently implementing Phase 1 - Core Telegram Integration`;

    try {
      await this.bot.sendMessage(msg.chat.id, statusMessage, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true
      });
    } catch (error) {
      this.logger.error('Failed to send status message:', error);
      throw error;
    }
  }

  /**
   * /ping - Check bot response time
   */
  async ping(msg: TelegramMessage): Promise<void> {
    const start = Date.now();

    try {
      // Send initial message
      const sentMessage = await this.bot.sendMessage(msg.chat.id, '🏓 Pong!');
      const end = Date.now();
      const responseTime = end - start;

      // Edit the message to include response time
      await this.bot.editMessageText(
        `🏓 *Ping Response*\n\n` +
        `⚡ Response time: ${responseTime}ms\n` +
        `🤖 Bot Status: 🟢 Online\n` +
        `📱 Telegram: 🟢 Connected`,
        {
          chat_id: msg.chat.id,
          message_id: sentMessage.message_id,
          parse_mode: 'Markdown'
        }
      );
    } catch (error) {
      this.logger.error('Failed to send ping response:', error);
      throw error;
    }
  }

  /**
   * /restart - Restart daemon (admin only)
   */
  async restart(msg: TelegramMessage): Promise<void> {
    const userId = msg.from.id.toString();
    if (!this.config.adminUsers.includes(userId)) {
      await this.bot.sendMessage(msg.chat.id, '🚫 This command requires admin privileges.');
      return;
    }

    try {
      await this.bot.sendMessage(
        msg.chat.id,
        `🔄 *Restarting Hypnos Daemon...*\n\n` +
        `👤 *Initiated by:* ${msg.from.first_name}\n` +
        `⏰ *Restarting:* ${new Date().toLocaleString()}\n\n` +
        `⏳ The daemon will restart momentarily. I'll be back online shortly.`,
        { parse_mode: 'Markdown' }
      );

      // Emit restart event for the daemon to handle
      this.bot.emit('restartDaemon', { initiatedBy: msg.from.username });

    } catch (error) {
      this.logger.error('Failed to handle restart command:', error);
      throw error;
    }
  }

  /**
   * /logs [lines] - View recent logs (admin only)
   */
  async logs(msg: TelegramMessage, args: string[]): Promise<void> {
    const userId = msg.from.id.toString();
    if (!this.config.adminUsers.includes(userId)) {
      await this.bot.sendMessage(msg.chat.id, '🚫 This command requires admin privileges.');
      return;
    }

    const lines = args.length > 0 ? parseInt(args[0]) : 20;
    if (isNaN(lines) || lines < 1 || lines > 100) {
      await this.bot.sendMessage(
        msg.chat.id,
        `❌ Invalid number of lines. Please specify a number between 1 and 100.\n\n` +
        `Usage: /logs [lines]`
      );
      return;
    }

    // Get mock logs for now - this will be connected to real logs later
    const mockLogs = this.getMockLogs(lines);

    try {
      await this.bot.sendMessage(msg.chat.id, mockLogs, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true
      });
    } catch (error) {
      this.logger.error('Failed to send logs:', error);
      throw error;
    }
  }

  /**
   * /config get - View configuration (admin only)
   */
  async config(msg: TelegramMessage, args: string[]): Promise<void> {
    const userId = msg.from.id.toString();
    if (!this.config.adminUsers.includes(userId)) {
      await this.bot.sendMessage(msg.chat.id, '🚫 This command requires admin privileges.');
      return;
    }

    if (args.length === 0 || args[0] !== 'get') {
      await this.bot.sendMessage(
        msg.chat.id,
        `❌ Usage: /config get\n\n` +
        `Shows current configuration (sensitive values hidden).`
      );
      return;
    }

    try {
      const configMessage = `⚙️ *Current Configuration*

🌙 *Daemon:*
• Port: ${this.config.enabled ? 'Enabled' : 'Disabled'}
• Status: ${this.config.enabled ? '🟢' : '🔴'}

📱 *Telegram:*
• Enabled: ${this.config.enabled ? '✅' : '❌'}
• Notifications: ${this.config.enableNotifications ? '✅' : '❌'}
• Allowed Users: ${this.config.allowedUsers.length}
• Admin Users: ${this.config.adminUsers.length}
• Notification Level: ${this.config.notificationLevel}

🔒 *Security:*
• Bot Token: ${this.config.botToken ? '✅ Set' : '❌ Not set'}

💡 *Note:* Sensitive values are hidden for security.`;

      await this.bot.sendMessage(msg.chat.id, configMessage, {
        parse_mode: 'Markdown',
        disable_web_page_preview: true
      });
    } catch (error) {
      this.logger.error('Failed to send config:', error);
      throw error;
    }
  }

  /**
   * Handle unknown commands
   */
  async unknownCommand(msg: TelegramMessage, command: string): Promise<void> {
    try {
      await this.bot.sendMessage(
        msg.chat.id,
        `❓ Unknown command: \`${command}\`\n\n` +
        `Available commands:\n` +
        `/start - Welcome message\n` +
        `/help - Show all commands\n` +
        `/status - Check daemon status\n` +
        `/ping - Test bot response\n` +
        `${this.config.adminUsers.includes(msg.from.id.toString()) ? '/restart - Restart daemon\n/logs - View logs\n/config get - View config\n' : ''}` +
        `\nUse /help for more details.`,
        { parse_mode: 'Markdown' }
      );
    } catch (error) {
      this.logger.error('Failed to send unknown command response:', error);
      throw error;
    }
  }

  /**
   * Get mock uptime for demo purposes
   */
  private getMockUptime(): string {
    const mockStart = Date.now() - (2 * 60 * 60 * 1000); // 2 hours ago
    const uptime = Date.now() - mockStart;
    const hours = Math.floor(uptime / (1000 * 60 * 60));
    const minutes = Math.floor((uptime % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${minutes}m`;
  }

  /**
   * Get mock logs for demo purposes
   */
  private getMockLogs(lines: number): string {
    const baseLogs = [
      '[2024-01-15 14:30:22] ℹ️  🌙 Hypnos daemon started',
      '[2024-01-15 14:30:23] ℹ️  🌐 Web server running on http://localhost:3000',
      '[2024-01-15 14:30:24] ℹ️  📱 Telegram bot connected: @hypnos_demo_bot',
      '[2024-01-15 14:30:25] ℹ️  ⏰ Cron scheduler not yet implemented',
      '[2024-01-15 14:30:26] ℹ️  🎯 Phase 1 - Core Telegram Integration in progress',
      '[2024-01-15 14:31:10] ℹ️  📊 Status request from @' + (this.config.adminUsers[0] || 'user'),
      '[2024-01-15 14:31:15] ℹ️  🏓 Ping request: 45ms response time',
      '[2024-01-15 14:31:20] ℹ️  📋 Help command executed',
      '[2024-01-15 14:31:25] ℹ️  🔄 Bot connection test successful',
      '[2024-01-15 14:31:30] ℹ️  📱 Telegram bot polling normally',
      '[2024-01-15 14:31:35] ℹ️  ⚙️ Configuration loaded successfully',
      '[2024-01-15 14:31:40] ℹ️  🔐 Security validation passed',
      '[2024-01-15 14:31:45] ℹ️  🎯 Ready for Phase 2 implementation',
    ];

    // Return the requested number of lines from the end
    const recentLogs = baseLogs.slice(-lines);

    return `📋 *Recent Daemon Logs* (Last ${recentLogs.length} lines)\n\n` +
           recentLogs.join('\n') +
           `\n\n💡 *Note:* This is mock data for Phase 1. Real logs will be available in Phase 2.`;
  }
}