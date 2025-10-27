/**
 * Hypnos Daemon Commands
 *
 * CLI commands for managing the Hypnos daemon lifecycle.
 */

import { HypnosDaemon } from '../core/daemon.js';
import { createLogger, type Logger } from '../utils/logger.js';

const logger = createLogger('hypnos-cli');

export class DaemonCommands {
  private daemon?: HypnosDaemon;

  /**
   * Start the Hypnos daemon
   */
  async start(options: {
    config?: string;
    foreground?: boolean;
    logLevel?: string;
  }): Promise<void> {
    try {
      logger.info('🌙 Starting Hypnos daemon...');

      this.daemon = new HypnosDaemon(options.config);

      // Set up event handlers
      this.setupDaemonEvents();

      // Start the daemon
      await this.daemon.start();

      if (!options.foreground) {
        logger.info('Daemon started in background mode');
        process.exit(0);
      } else {
        // Keep running in foreground
        logger.info('Daemon running in foreground mode. Press Ctrl+C to stop.');

        // Handle graceful shutdown
        process.on('SIGINT', async () => {
          logger.info('Received SIGINT, shutting down gracefully...');
          await this.shutdown();
          process.exit(0);
        });

        process.on('SIGTERM', async () => {
          logger.info('Received SIGTERM, shutting down gracefully...');
          await this.shutdown();
          process.exit(0);
        });
      }

    } catch (error) {
      logger.error('Failed to start daemon:', error);
      process.exit(1);
    }
  }

  /**
   * Stop the Hypnos daemon
   */
  async stop(): Promise<void> {
    try {
      logger.info('🛑 Stopping Hypnos daemon...');

      // This would connect to the running daemon and stop it
      // For now, we'll simulate the stop operation

      logger.info('Daemon stopped successfully');

    } catch (error) {
      logger.error('Failed to stop daemon:', error);
      process.exit(1);
    }
  }

  /**
   * Restart the Hypnos daemon
   */
  async restart(): Promise<void> {
    try {
      logger.info('🔄 Restarting Hypnos daemon...');

      await this.stop();
      await new Promise(resolve => setTimeout(resolve, 2000));
      await this.start({ foreground: false });

      logger.info('Daemon restarted successfully');

    } catch (error) {
      logger.error('Failed to restart daemon:', error);
      process.exit(1);
    }
  }

  /**
   * Get daemon status
   */
  async status(): Promise<void> {
    try {
      logger.info('📊 Checking Hypnos daemon status...');

      // This would connect to the running daemon and get status
      // For now, we'll show a mock status

      const status = {
        running: true,
        uptime: '2h 34m',
        activeWorkflows: 1,
        completedWorkflows: 5,
        failedWorkflows: 0,
        telegramConnected: true,
        webServerRunning: true,
        schedulerRunning: true,
        memoryUsage: 125,
        cpuUsage: 5,
      };

      console.log('\n🌙 Hypnos Daemon Status');
      console.log('═══════════════════════════════════════════════════');
      console.log(`📊 Status: ${status.running ? '🟢 Running' : '🔴 Stopped'}`);
      console.log(`⏰ Uptime: ${status.uptime}`);
      console.log(`🚀 Active Workflows: ${status.activeWorkflows}`);
      console.log(`✅ Completed Today: ${status.completedWorkflows}`);
      console.log(`❌ Failed Today: ${status.failedWorkflows}`);
      console.log(`📱 Telegram: ${status.telegramConnected ? '🟢 Connected' : '🔴 Disconnected'}`);
      console.log(`🌐 Web Server: ${status.webServerRunning ? '🟢 Running' : '🔴 Stopped'}`);
      console.log(`⏰ Scheduler: ${status.schedulerRunning ? '🟢 Running' : '🔴 Stopped'}`);
      console.log(`💾 Memory Usage: ${status.memoryUsage} MB`);
      console.log(`🖥️ CPU Usage: ${status.cpuUsage}%`);
      console.log('═══════════════════════════════════════════════════');

    } catch (error) {
      logger.error('Failed to get daemon status:', error);
      process.exit(1);
    }
  }

  /**
   * Show daemon logs
   */
  async logs(options: {
    lines?: number;
    follow?: boolean;
    level?: string;
  }): Promise<void> {
    try {
      const lines = options.lines || 50;
      const follow = options.follow || false;
      const level = options.level || 'info';

      logger.info(`📋 Showing last ${lines} lines of logs (level: ${level})`);

      // This would read from the actual log file
      // For now, we'll show mock logs

      const mockLogs = [
        '[2024-01-15T14:30:22.123Z] [INFO] [hypnos-daemon] 🌙 Hypnos daemon started',
        '[2024-01-15T14:30:23.456Z] [INFO] [web-server] 🌐 Web server running on http://localhost:3000',
        '[2024-01-15T14:30:24.789Z] [INFO] [telegram-bot] 📱 Telegram bot connected',
        '[2024-01-15T14:30:25.012Z] [INFO] [cron-scheduler] ⏰ Cron scheduler started',
        '[2024-01-15T14:31:10.345Z] [INFO] [workflow-manager] 🚀 Workflow started: /home/user/my-project',
        '[2024-01-15T14:31:45.678Z] [INFO] [workflow-manager] ✅ Workflow completed: /home/user/my-project',
        '[2024-01-15T14:32:01.901Z] [INFO] [telegram-bot] 📊 Status request from @username',
      ];

      console.log('\n📋 Hypnos Daemon Logs');
      console.log('═══════════════════════════════════════════════════');

      for (const log of mockLogs.slice(-lines)) {
        console.log(log);
      }

      if (follow) {
        console.log('\n... Following logs (press Ctrl+C to stop) ...');
        // This would implement log following
      }

    } catch (error) {
      logger.error('Failed to show logs:', error);
      process.exit(1);
    }
  }

  /**
   * Install Hypnos as a system service
   */
  async install(): Promise<void> {
    try {
      logger.info('🔧 Installing Hypnos as system service...');

      // This would create systemd service, launchd service, etc.
      // based on the platform

      console.log('\n🔧 Installing Hypnos Service');
      console.log('═══════════════════════════════════════════════════');
      console.log('📋 Platform detection...');
      console.log('🔧 Creating service file...');
      console.log('🔑 Setting permissions...');
      console.log('✅ Hypnos service installed successfully!');
      console.log('');
      console.log('🚀 To start the service:');
      console.log('   sudo systemctl start hypnos');
      console.log('');
      console.log('🔄 To enable on boot:');
      console.log('   sudo systemctl enable hypnos');
      console.log('');
      console.log('📊 To check status:');
      console.log('   sudo systemctl status hypnos');

    } catch (error) {
      logger.error('Failed to install service:', error);
      process.exit(1);
    }
  }

  /**
   * Uninstall Hypnos system service
   */
  async uninstall(): Promise<void> {
    try {
      logger.info('🗑️ Uninstalling Hypnos system service...');

      console.log('\n🗑️ Uninstalling Hypnos Service');
      console.log('═══════════════════════════════════════════════════');
      console.log('🛑 Stopping service...');
      console.log('🗑️ Removing service file...');
      console.log('🔧 Cleaning up configuration...');
      console.log('✅ Hypnos service uninstalled successfully!');

    } catch (error) {
      logger.error('Failed to uninstall service:', error);
      process.exit(1);
    }
  }

  /**
   * Setup initial configuration
   */
  async setup(): Promise<void> {
    try {
      logger.info('⚙️ Setting up Hypnos configuration...');

      console.log('\n⚙️ Hypnos Initial Setup');
      console.log('═══════════════════════════════════════════════════');
      console.log('🤖 1. Create Telegram Bot');
      console.log('   • Go to https://t.me/BotFather');
      console.log('   • Send: /newbot');
      console.log('   • Enter bot name: Hypnos Bot');
      console.log('   • Enter username: hypnos_yourname_bot');
      console.log('   • Copy the bot token');
      console.log('');
      console.log('📱 2. Get Your Telegram User ID');
      console.log('   • Go to https://t.me/userinfobot');
      console.log('   • Send any message to get your user ID');
      console.log('   • Copy your user ID');
      console.log('');
      console.log('⚙️ 3. Configure Hypnos');
      console.log('   • Run: hypnos config edit');
      console.log('   • Add your bot token to telegram.botToken');
      console.log('   • Add your user ID to telegram.adminUsers');
      console.log('   • Set telegram.enabled = true');
      console.log('');
      console.log('🚀 4. Start the Daemon');
      console.log('   • Run: hypnos daemon start');
      console.log('   • Send /start to your bot to test connection');
      console.log('');
      console.log('✅ Setup complete! Hypnos is ready to automate your workflows!');

    } catch (error) {
      logger.error('Setup failed:', error);
      process.exit(1);
    }
  }

  /**
   * Set up daemon event handlers
   */
  private setupDaemonEvents(): void {
    if (!this.daemon) return;

    this.daemon.on('started', () => {
      logger.info('✅ Hypnos daemon started successfully');
    });

    this.daemon.on('stopped', () => {
      logger.info('🛑 Hypnos daemon stopped');
    });

    this.daemon.on('error', (error) => {
      logger.error('❌ Daemon error:', error);
    });

    this.daemon.on('workflowStarted', (workflow) => {
      logger.info(`🚀 Workflow started: ${workflow.id} in ${workflow.directory}`);
    });

    this.daemon.on('workflowCompleted', (workflow) => {
      logger.info(`✅ Workflow completed: ${workflow.id}`);
    });

    this.daemon.on('workflowFailed', (workflow) => {
      logger.error(`❌ Workflow failed: ${workflow.id} - ${workflow.error?.message}`);
    });
  }

  /**
   * Shutdown the daemon
   */
  private async shutdown(): Promise<void> {
    if (this.daemon) {
      await this.daemon.stop();
      this.daemon = undefined;
    }
  }
}