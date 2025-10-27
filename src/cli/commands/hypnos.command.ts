/**
 * Hypnos CLI Command
 *
 * Main CLI interface for the Hypnos daemon management.
 */

import { Command } from 'commander';
import { DaemonCommands } from '../../hypnos/commands/daemon.js';

const daemonCommands = new DaemonCommands();

export const hypnosCommand = new Command('hypnos')
  .description('Hypnos - Workflow Automation Daemon');

// Daemon management
hypnosCommand
  .command('daemon')
  .description('Daemon management commands');

hypnosCommand
  .command('start')
  .description('Start the Hypnos daemon')
  .option('-f, --foreground', 'Run in foreground mode')
  .option('-c, --config <path>', 'Path to configuration file')
  .option('-l, --log-level <level>', 'Log level (debug|info|warn|error)', 'info')
  .action(async (options) => {
    await daemonCommands.start(options);
  });

hypnosCommand
  .command('stop')
  .description('Stop the Hypnos daemon')
  .action(async () => {
    await daemonCommands.stop();
  });

hypnosCommand
  .command('restart')
  .description('Restart the Hypnos daemon')
  .action(async () => {
    await daemonCommands.restart();
  });

hypnosCommand
  .command('status')
  .description('Check daemon status')
  .action(async () => {
    await daemonCommands.status();
  });

hypnosCommand
  .command('logs')
  .description('Show daemon logs')
  .option('-n, --lines <number>', 'Number of lines to show', '50')
  .option('-f, --follow', 'Follow log output')
  .option('-l, --level <level>', 'Log level filter (debug|info|warn|error)', 'info')
  .action(async (options) => {
    await daemonCommands.logs({
      lines: parseInt(options.lines),
      follow: options.follow,
      level: options.level,
    });
  });

hypnosCommand
  .command('install')
  .description('Install Hypnos as system service')
  .action(async () => {
    await daemonCommands.install();
  });

hypnosCommand
  .command('uninstall')
  .description('Uninstall Hypnos system service')
  .action(async () => {
    await daemonCommands.uninstall();
  });

hypnosCommand
  .command('setup')
  .description('Initial setup wizard')
  .action(async () => {
    await daemonCommands.setup();
  });

// Configuration management
hypnosCommand
  .command('config')
  .description('Configuration management');

hypnosCommand
  .command('config')
  .description('Configuration management')
  .argument('[action]', 'Action to perform (get|set|edit|validate|reset)')
  .argument('[key]', 'Configuration key')
  .argument('[value]', 'Configuration value')
  .action(async (action, key, value) => {
    // This would be implemented
    console.log('Configuration management:', { action, key, value });
  });

// Template management
hypnosCommand
  .command('template')
  .description('Template management');

hypnosCommand
  .command('template')
  .description('Template management')
  .argument('[action]', 'Action to perform (list|use|info|create)')
  .argument('[name]', 'Template name')
  .argument('[directory]', 'Target directory')
  .action(async (action, name, directory) => {
    // This would be implemented
    console.log('Template management:', { action, name, directory });
  });

// Schedule management
hypnosCommand
  .command('schedule')
  .description('Schedule management');

hypnosCommand
  .command('schedule')
  .description('Schedule management')
  .argument('[action]', 'Action to perform (list|add|remove|toggle)')
  .argument('[cron]', 'Cron expression')
  .argument('[directory]', 'Target directory')
  .action(async (action, cron, directory) => {
    // This would be implemented
    console.log('Schedule management:', { action, cron, directory });
  });