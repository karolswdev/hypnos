/**
 * Hypnos Daemon Core - Phase 1 Integration with Workspaces
 *
 * The main daemon process that manages the Telegram bot integration
 * and secure workspace management for Phase 1 - Core Telegram Integration.
 */

import { EventEmitter } from 'node:events';
import { HypnosTelegramBot } from '../integrations/telegram/bot.js';
import { ConfigManager, type HypnosConfig } from './config.js';
import { WorkspaceManager } from './workspace-manager.js';
import { createLogger, type Logger } from '../utils/logger.js';

export interface DaemonStatus {
  uptime: number;
  running: boolean;
  activeWorkflows: number;
  completedWorkflows: number;
  failedWorkflows: number;
  telegramConnected: boolean;
  webServerRunning: boolean;
  schedulerRunning: boolean;
  lastActivity: string;
  totalWorkspaces: number;
  activeWorkspaces: number;
}

export class HypnosDaemon extends EventEmitter {
  private config: HypnosConfig;
  private configManager: ConfigManager;
  private logger: Logger;

  private telegramBot?: HypnosTelegramBot;
  private workspaceManager?: WorkspaceManager;

  private startTime: Date;
  private isRunning: boolean = false;

  constructor(configPath?: string) {
    super();
    this.configManager = new ConfigManager(configPath);
    this.startTime = new Date();
    this.logger = createLogger('hypnos-daemon');
  }

  /**
   * Initialize and start the daemon
   */
  async start(): Promise<void> {
    try {
      this.logger.info('🌙 Starting Hypnos daemon - Phase 1: Core Telegram Integration with Workspaces');

      // Load and validate configuration
      this.config = await this.configManager.init();
      const validation = this.configManager.validate(this.config);

      if (!validation.valid) {
        throw new Error(`Configuration validation failed:\n${validation.errors.join('\n')}`);
      }

      // Create secure directories
      await this.configManager.createSecureDirectories();

      // Initialize workspace manager
      await this.initializeWorkspaceManager();

      // Initialize Telegram bot
      await this.initializeTelegramBot();

      // Start services
      await this.startServices();

      this.isRunning = true;
      this.logger.info('✅ Hypnos daemon Phase 1 started successfully');
      this.emit('started');

    } catch (error) {
      this.logger.error('❌ Failed to start Hypnos daemon:', error);
      this.emit('error', error);
      throw error;
    }
  }

  /**
   * Stop the daemon gracefully
   */
  async stop(): Promise<void> {
    this.logger.info('🛑 Stopping Hypnos daemon...');

    try {
      this.isRunning = false;

      // Stop Telegram bot
      if (this.telegramBot) {
        await this.telegramBot.stop();
      }

      this.logger.info('✅ Hypnos daemon stopped successfully');
      this.emit('stopped');

    } catch (error) {
      this.logger.error('❌ Error stopping daemon:', error);
      this.emit('error', error);
      throw error;
    }
  }

  /**
   * Get daemon status
   */
  getStatus(): DaemonStatus {
    const workspaceStats = this.workspaceManager?.getStats() || {
      totalWorkspaces: 0,
      activeWorkspaces: 0,
      totalSize: 0,
      totalFiles: 0,
      averageSize: 0,
    };

    return {
      uptime: Date.now() - this.startTime.getTime(),
      running: this.isRunning,
      activeWorkflows: 0, // Phase 1 - no workflow execution yet
      completedWorkflows: 0,
      failedWorkflows: 0,
      telegramConnected: this.telegramBot?.isConnected() ?? false,
      webServerRunning: false, // Phase 1 - web server not integrated yet
      schedulerRunning: false, // Phase 1 - scheduler not implemented yet
      lastActivity: new Date().toISOString(),
      totalWorkspaces: workspaceStats.totalWorkspaces,
      activeWorkspaces: workspaceStats.activeWorkspaces,
    };
  }

  /**
   * Get Telegram bot instance
   */
  getTelegramBot(): HypnosTelegramBot | undefined {
    return this.telegramBot;
  }

  /**
   * Get workspace manager instance
   */
  getWorkspaceManager(): WorkspaceManager | undefined {
    return this.workspaceManager;
  }

  /**
   * Update configuration
   */
  async updateConfig(updates: Partial<HypnosConfig>): Promise<void> {
    await this.configManager.update(updates);
    this.config = await this.configManager.load();

    // Restart services that need reconfiguration
    await this.reconfigureServices();
    this.emit('configUpdated', this.config);
  }

  /**
   * Initialize workspace manager
   */
  private async initializeWorkspaceManager(): Promise<void> {
    try {
      this.logger.info('📂 Initializing workspace manager...');

      if (!this.config.workspaces.enabled) {
        this.logger.warn('📂 Workspaces are disabled in configuration');
        return;
      }

      this.workspaceManager = new WorkspaceManager(this.config.daemon.dataDir);

      const stats = this.workspaceManager.getStats();
      this.logger.info(`📂 Workspace manager initialized: ${stats.totalWorkspaces} workspaces, ${this.formatFileSize(stats.totalSize)} used`);

    } catch (error) {
      this.logger.error('Failed to initialize workspace manager:', error);
      throw error;
    }
  }

  /**
   * Initialize Telegram bot
   */
  private async initializeTelegramBot(): Promise<void> {
    if (!this.config.telegram.enabled) {
      this.logger.info('📱 Telegram bot disabled in configuration');
      return;
    }

    try {
      this.logger.info('🤖 Initializing Telegram bot...');
      this.telegramBot = new HypnosTelegramBot(this.config.telegram);

      // Initialize command handler with workspace manager
      if (this.workspaceManager) {
        this.telegramBot.initializeCommandHandler(this.workspaceManager);
      }

      // Set up event handlers
      this.setupTelegramBotEvents();

      // Start the bot
      await this.telegramBot.start();

    } catch (error) {
      this.logger.error('Failed to initialize Telegram bot:', error);
      throw error;
    }
  }

  /**
   * Set up Telegram bot event handlers
   */
  private setupTelegramBotEvents(): void {
    if (!this.telegramBot) return;

    this.telegramBot.on('connected', (botInfo) => {
      this.logger.info(`📱 Telegram bot connected: @${botInfo.username}`);
    });

    this.telegramBot.on('disconnected', () => {
      this.logger.warn('📱 Telegram bot disconnected');
    });

    this.telegramBot.on('error', (error) => {
      this.logger.error('📱 Telegram bot error:', error);
    });

    this.telegramBot.on('message', (msg) => {
      this.logger.debug(`📨 Message from @${msg.from.username || msg.from.first_name}: ${msg.text}`);
      this.emit('telegramMessage', msg);
    });

    // Handle restart requests from Telegram
    this.telegramBot.getBot().on('restartDaemon', async (data: { initiatedBy: string }) => {
      this.logger.info(`🔄 Restart requested via Telegram by: ${data.initiatedBy}`);

      // Send notification to admins
      if (this.telegramBot) {
        await this.telegramBot.notifySystemAlert({
          type: 'info',
          title: 'Daemon Restart',
          message: `Daemon restart requested by ${data.initiatedBy} via Telegram command.`,
          details: 'Phase 1: This is a simulation. Real restart will be implemented in future phases.'
        });
      }

      this.emit('restartRequested', data);
    });
  }

  /**
   * Start all services
   */
  private async startServices(): Promise<void> {
    this.logger.info('🚀 Starting Hypnos services...');

    // Phase 1: Telegram bot and workspace manager are running
    // Future phases will add:
    // - Web server
    // - Cron scheduler
    // - Workflow manager
    // - Template system

    const workspaceStats = this.workspaceManager?.getStats();
    if (workspaceStats) {
      this.logger.info(`📂 Workspace system ready: ${workspaceStats.totalWorkspaces} workspaces available`);
    }

    this.logger.info('✅ Phase 1 services started successfully');
  }

  /**
   * Reconfigure services after config update
   */
  private async reconfigureServices(): Promise<void> {
    this.logger.info('🔄 Reconfiguring services...');

    // For Phase 1, we only need to handle Telegram bot and workspace manager reconfiguration
    if (this.telegramBot && this.config.telegram.enabled) {
      this.logger.info('📱 Reconfiguring Telegram bot...');
      // In a full implementation, we would restart the bot with new config
    }

    if (this.config.workspaces.enabled && !this.workspaceManager) {
      this.logger.info('📂 Initializing workspace manager after config change...');
      await this.initializeWorkspaceManager();
    }

    this.logger.info('✅ Services reconfigured');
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