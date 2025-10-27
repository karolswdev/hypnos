#!/usr/bin/env node

/**
 * Test Script for Hypnos Telegram Bot - Phase 1 with Workspaces
 *
 * This script demonstrates the working Telegram bot integration
 * with secure workspace management for Phase 1.
 */

import { HypnosTelegramBot } from './integrations/telegram/bot.js';
import type { TelegramConfig } from './integrations/telegram/bot.js';
import { createLogger } from './utils/logger.js';
import { WorkspaceManager } from './core/workspace-manager.js';
import { ConfigManager } from './core/config.js';

const logger = createLogger('test-telegram-bot');

/**
 * Create test configuration for the Telegram bot
 */
function createTestConfig(): TelegramConfig {
  const botToken = process.env.HYPNOS_BOT_TOKEN;
  const adminUserId = process.env.HYPNOS_ADMIN_USER_ID;

  if (!botToken) {
    logger.error('❌ Missing HYPNOS_BOT_TOKEN environment variable');
    logger.info('Please set your bot token:');
    logger.info('export HYPNOS_BOT_TOKEN="your_bot_token_here"');
    process.exit(1);
  }

  if (!adminUserId) {
    logger.error('❌ Missing HYPNOS_ADMIN_USER_ID environment variable');
    logger.info('Please set your Telegram user ID:');
    logger.info('export HYPNOS_ADMIN_USER_ID="your_user_id_here"');
    process.exit(1);
  }

  return {
    enabled: true,
    botToken,
    allowedUsers: [adminUserId],
    adminUsers: [adminUserId],
    enableNotifications: true,
    notificationLevel: 'all',
  };
}

/**
 * Test the Telegram bot functionality
 */
async function testTelegramBot(): Promise<void> {
  logger.info('🌙 Starting Hypnos Telegram Bot Test - Phase 1 with Workspaces');
  logger.info('═══════════════════════════════════════════════════');

  const config = createTestConfig();
  const bot = new HypnosTelegramBot(config);

  // Initialize workspace manager and command handler
  const configManager = new ConfigManager();
  await configManager.createSecureDirectories();
  const hypnosConfig = await configManager.load();

  const workspaceManager = new WorkspaceManager(hypnosConfig.daemon.dataDir);
  bot.initializeCommandHandler(workspaceManager);

  // Set up event handlers
  bot.on('connected', (botInfo) => {
    logger.info(`✅ Bot connected: @${botInfo.username} (ID: ${botInfo.id})`);
    logger.info('');
    logger.info('🚀 Test Commands Available:');
    logger.info('• /start - Welcome message');
    logger.info('• /help - Show all commands');
    logger.info('• /status - Check daemon status (mock)');
    logger.info('• /ping - Test response time');
    logger.info('• /logs [lines] - View mock logs');
    logger.info('• /config get - View configuration');
    logger.info('• /restart - Simulate restart command');
    logger.info('');
    logger.info('📂 Workspace Commands (NEW!):');
    logger.info('• /workspace create <name> [desc] - Create workspace');
    logger.info('• /workspace list - List your workspaces');
    logger.info('• /workspace info <name> - Show workspace details');
    logger.info('• /workspace delete <name> - Delete workspace');
    logger.info('• /workspace search <query> - Search workspaces');
    logger.info('• /workspace stats - Show workspace statistics');
    logger.info('• /ws - Alias for /workspace');
    logger.info('');
    logger.info('🔒 Security Features:');
    logger.info('• All workspaces isolated in ~/.hypnos/workspaces/');
    logger.info('• User-based access control');
    logger.info('• File type restrictions');
    logger.info('• Path traversal protection');
    logger.info('');
    logger.info('📱 Send any command to your bot to test it!');
    logger.info('═══════════════════════════════════════════════════');
  });

  bot.on('disconnected', () => {
    logger.info('🔌 Bot disconnected');
  });

  bot.on('error', (error) => {
    logger.error('❌ Bot error:', error);
  });

  bot.on('message', (msg) => {
    logger.info(`📨 Message from @${msg.from.username || msg.from.first_name}: ${msg.text}`);
  });

  bot.on('restartDaemon', (data) => {
    logger.info(`🔄 Restart requested by: ${data.initiatedBy}`);
    logger.info('⏳ Simulating daemon restart...');
    setTimeout(() => {
      logger.info('✅ Daemon restart simulation complete');
    }, 2000);
  });

  try {
    // Start the bot
    await bot.start();
    logger.info('🎯 Phase 1 Telegram Bot with Workspaces is running!');

    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      logger.info('\n🛑 Shutting down test bot...');
      await bot.stop();
      logger.info('✅ Test bot stopped');
      process.exit(0);
    });

    process.on('SIGTERM', async () => {
      logger.info('\n🛑 Shutting down test bot...');
      await bot.stop();
      logger.info('✅ Test bot stopped');
      process.exit(0);
    });

  } catch (error) {
    logger.error('❌ Failed to start bot:', error);
    process.exit(1);
  }
}

/**
 * Show setup instructions
 */
function showSetupInstructions(): void {
  logger.info('🔧 Hypnos Telegram Bot Setup - Phase 1 Test with Workspaces');
  logger.info('═══════════════════════════════════════════════════');
  logger.info('');
  logger.info('1️⃣ Create a Telegram Bot:');
  logger.info('   • Go to https://t.me/BotFather');
  logger.info('   • Send: /newbot');
  logger.info('   • Enter bot name: Hypnos Test Bot');
  logger.info('   • Enter username: hypnos_yourname_bot');
  logger.info('   • Copy the bot token');
  logger.info('');
  logger.info('2️⃣ Get Your Telegram User ID:');
  logger.info('   • Go to https://t.me/userinfobot');
  logger.info('   • Send any message to get your user ID');
  logger.info('   • Copy your user ID');
  logger.info('');
  logger.info('3️⃣ Set Environment Variables:');
  logger.info('   export HYPNOS_BOT_TOKEN="your_bot_token_here"');
  logger.info('   export HYPNOS_ADMIN_USER_ID="your_user_id_here"');
  logger.info('');
  logger.info('4️⃣ Run the Test:');
  logger.info('   npm run hypnos:test');
  logger.info('');
  logger.info('5️⃣ Test the Bot:');
  logger.info('   • Send /start to your bot');
  logger.info('   • Try basic commands: /status, /ping, /help');
  logger.info('   • Test workspace commands: /workspace create test-project');
  logger.info('   • Check the console output');
  logger.info('   • Verify workspace creation in ~/.hypnos/workspaces/');
  logger.info('');
  logger.info('🔒 Security Verification:');
  logger.info('   • Check that workspaces are created in ~/.hypnos/workspaces/');
  logger.info('   • Verify each workspace has isolated subdirectories');
  logger.info('   • Test unauthorized user access (use different account)');
  logger.info('');
  logger.info('═══════════════════════════════════════════════════');
}

// Check if environment variables are set
if (!process.env.HYPNOS_BOT_TOKEN || !process.env.HYPNOS_ADMIN_USER_ID) {
  showSetupInstructions();
  process.exit(1);
}

// Run the test
testTelegramBot().catch((error) => {
  logger.error('❌ Test failed:', error);
  process.exit(1);
});