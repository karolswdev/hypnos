/**
 * Hypnos Configuration System
 *
 * Manages daemon configuration, Telegram bot settings,
 * user preferences, and workspace management with security.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface HypnosConfig {
  // Daemon configuration
  daemon: {
    port: number;
    host: string;
    logLevel: 'debug' | 'info' | 'warn' | 'error';
    dataDir: string;
    maxWorkflows: number;
    workflowTimeout: number; // minutes
  };

  // Workspace configuration
  workspaces: {
    enabled: boolean;
    baseDir: string;
    maxWorkspacesPerUser: number;
    maxWorkspaceSize: number; // MB
    autoCleanup: boolean;
    cleanupAfterDays: number;
    allowedFileTypes: string[];
    blockedFileTypes: string[];
  };

  // Telegram integration
  telegram: {
    enabled: boolean;
    botToken: string;
    webhookUrl?: string;
    allowedUsers: string[];
    adminUsers: string[];
    enableNotifications: boolean;
    notificationLevel: 'all' | 'errors' | 'completion' | 'none';
  };

  // Web server (existing)
  web: {
    enabled: boolean;
    port: number;
    host: string;
    autoOpen: boolean;
  };

  // Cron scheduling
  scheduling: {
    enabled: boolean;
    timezone: string;
    maxConcurrentJobs: number;
  };

  // Workflow templates
  templates: {
    enabled: boolean;
    autoUpdate: boolean;
    customTemplatesDir: string;
  };

  // Security
  security: {
    allowedDirectories: string[];
    requireAuthForRemoteExecution: boolean;
    sanitizeCommands: boolean;
    enableWorkspaceIsolation: boolean;
    maxWorkspaceFiles: number;
    blockShellAccess: boolean;
  };
}

export class ConfigManager {
  private configPath: string;
  private defaultConfig: HypnosConfig;

  constructor(configPath?: string) {
    this.configPath = configPath || path.join(homedir(), '.hypnos', 'config.json');
    this.defaultConfig = this.getDefaultConfig();
  }

  /**
   * Get the default configuration
   */
  private getDefaultConfig(): HypnosConfig {
    const dataDir = path.join(homedir(), '.hypnos');
    const workspacesDir = path.join(dataDir, 'workspaces');

    return {
      daemon: {
        port: 3001,
        host: 'localhost',
        logLevel: 'info',
        dataDir,
        maxWorkflows: 10,
        workflowTimeout: 60, // 1 hour
      },

      workspaces: {
        enabled: true,
        baseDir: workspacesDir,
        maxWorkspacesPerUser: 10,
        maxWorkspaceSize: 1024, // 1GB
        autoCleanup: true,
        cleanupAfterDays: 30,
        allowedFileTypes: [
          '.js', '.ts', '.jsx', '.tsx', '.json', '.md', '.txt', '.yml', '.yaml',
          '.py', '.java', '.cpp', '.c', '.h', '.go', '.rs', '.php', '.rb',
          '.html', '.css', '.scss', '.less', '.svg', '.png', '.jpg', '.jpeg',
          '.gif', '.pdf', '.zip', '.tar', '.gz', '.csv', '.xml', '.env',
          '.gitignore', '.dockerfile', 'docker-compose.yml', 'package.json'
        ],
        blockedFileTypes: [
          '.exe', '.bat', '.cmd', '.com', '.pif', '.scr', '.vbs', '.js', '.jar',
          '.app', '.deb', '.rpm', '.dmg', '.pkg', '.msi', '.iso', '.img',
          '.key', '.pem', '.crt', '.p12', '.pfx', '.der', '.csr'
        ],
      },

      telegram: {
        enabled: false,
        botToken: '',
        allowedUsers: [],
        adminUsers: [],
        enableNotifications: true,
        notificationLevel: 'all',
      },

      web: {
        enabled: true,
        port: 3000,
        host: 'localhost',
        autoOpen: false,
      },

      scheduling: {
        enabled: true,
        timezone: 'UTC',
        maxConcurrentJobs: 3,
      },

      templates: {
        enabled: true,
        autoUpdate: false,
        customTemplatesDir: path.join(dataDir, 'templates'),
      },

      security: {
        allowedDirectories: [workspacesDir], // Only allow workspaces directory
        requireAuthForRemoteExecution: true,
        sanitizeCommands: true,
        enableWorkspaceIsolation: true,
        maxWorkspaceFiles: 10000,
        blockShellAccess: true,
      },
    };
  }

  /**
   * Load configuration from file
   */
  async load(): Promise<HypnosConfig> {
    try {
      if (fs.existsSync(this.configPath)) {
        const configData = fs.readFileSync(this.configPath, 'utf-8');
        const config = JSON.parse(configData);
        return { ...this.defaultConfig, ...config };
      }
    } catch (error) {
      console.warn(`Failed to load config from ${this.configPath}, using defaults:`, error);
    }

    return this.defaultConfig;
  }

  /**
   * Save configuration to file
   */
  async save(config: HypnosConfig): Promise<void> {
    try {
      const configDir = path.dirname(this.configPath);
      if (!fs.existsSync(configDir)) {
        fs.mkdirSync(configDir, { recursive: true });
      }

      fs.writeFileSync(this.configPath, JSON.stringify(config, null, 2));
      console.log(`Configuration saved to ${this.configPath}`);
    } catch (error) {
      throw new Error(`Failed to save config to ${this.configPath}: ${error}`);
    }
  }

  /**
   * Initialize configuration for first-time setup
   */
  async init(): Promise<HypnosConfig> {
    if (!fs.existsSync(this.configPath)) {
      console.log('Initializing Hypnos configuration...');
      await this.save(this.defaultConfig);
      console.log(`Created default configuration at ${this.configPath}`);
      console.log('\n⚠️  SETUP REQUIRED:');
      console.log('1. Create a Telegram bot at https://t.me/BotFather');
      console.log('2. Get your bot token and add it to the config');
      console.log('3. Get your Telegram user ID and add it to allowedUsers');
      console.log('4. Run: hypnos config --edit');
    }
    return this.load();
  }

  /**
   * Update specific configuration sections
   */
  async update(updates: Partial<HypnosConfig>): Promise<void> {
    const config = await this.load();
    const updatedConfig = this.mergeConfig(config, updates);
    await this.save(updatedConfig);
  }

  /**
   * Deep merge configuration updates
   */
  private mergeConfig(base: HypnosConfig, updates: Partial<HypnosConfig>): HypnosConfig {
    const merged = { ...base };

    for (const [key, value] of Object.entries(updates)) {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        merged[key as keyof HypnosConfig] = {
          ...merged[key as keyof HypnosConfig] as Record<string, unknown>,
          ...value,
        } as any;
      } else if (value !== undefined) {
        merged[key as keyof HypnosConfig] = value as any;
      }
    }

    return merged;
  }

  /**
   * Validate configuration
   */
  validate(config: HypnosConfig): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Validate daemon configuration
    if (config.daemon.port < 1 || config.daemon.port > 65535) {
      errors.push('Daemon port must be between 1 and 65535');
    }
    if (config.daemon.workflowTimeout < 1) {
      errors.push('Workflow timeout must be at least 1 minute');
    }

    // Validate workspace configuration
    if (config.workspaces.enabled) {
      if (config.workspaces.maxWorkspacesPerUser < 1 || config.workspaces.maxWorkspacesPerUser > 100) {
        errors.push('Max workspaces per user must be between 1 and 100');
      }
      if (config.workspaces.maxWorkspaceSize < 10 || config.workspaces.maxWorkspaceSize > 10240) {
        errors.push('Max workspace size must be between 10MB and 10GB');
      }
      if (config.workspaces.allowedFileTypes.length === 0) {
        errors.push('At least one allowed file type is required');
      }
    }

    // Validate Telegram configuration if enabled
    if (config.telegram.enabled) {
      if (!config.telegram.botToken) {
        errors.push('Telegram bot token is required when Telegram is enabled');
      }
      if (config.telegram.allowedUsers.length === 0) {
        errors.push('At least one allowed Telegram user is required');
      }
    }

    // Validate security settings
    if (config.security.allowedDirectories.length === 0) {
      errors.push('At least one allowed directory is required for security');
    }

    if (config.security.enableWorkspaceIsolation && !config.workspaces.enabled) {
      errors.push('Workspace isolation requires workspaces to be enabled');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Get workspace-specific configuration
   */
  getWorkspaceConfig(): HypnosConfig['workspaces'] {
    return this.defaultConfig.workspaces;
  }

  /**
   * Get security configuration
   */
  getSecurityConfig(): HypnosConfig['security'] {
    return this.defaultConfig.security;
  }

  /**
   * Check if file type is allowed
   */
  isFileTypeAllowed(filename: string, config: HypnosConfig): boolean {
    const ext = path.extname(filename).toLowerCase();

    // Check blocked types first (security priority)
    if (config.workspaces.blockedFileTypes.includes(ext)) {
      return false;
    }

    // Check allowed types
    return config.workspaces.allowedFileTypes.includes(ext) || ext === '';
  }

  /**
   * Get configuration file path
   */
  getConfigPath(): string {
    return this.configPath;
  }

  /**
   * Create secure default directories
   */
  async createSecureDirectories(): Promise<void> {
    const config = await this.load();
    const directories = [
      config.daemon.dataDir,
      config.workspaces.baseDir,
      path.join(config.daemon.dataDir, 'logs'),
      path.join(config.daemon.dataDir, 'temp'),
      path.join(config.daemon.dataDir, 'backups'),
      config.templates.customTemplatesDir,
    ];

    for (const dir of directories) {
      if (!fs.existsSync(dir)) {
        try {
          fs.mkdirSync(dir, { recursive: true });
          console.log(`Created directory: ${dir}`);
        } catch (error) {
          console.error(`Failed to create directory ${dir}:`, error);
        }
      }
    }

    // Create .gitignore files to prevent accidental commits
    const gitignoreDirs = [
      config.workspaces.baseDir,
      path.join(config.daemon.dataDir, 'temp'),
      path.join(config.daemon.dataDir, 'logs'),
    ];

    for (const dir of gitignoreDirs) {
      const gitignorePath = path.join(dir, '.gitignore');
      if (!fs.existsSync(gitignorePath)) {
        try {
          fs.writeFileSync(gitignorePath, '*\n!.gitignore\n');
        } catch (error) {
          console.error(`Failed to create .gitignore in ${dir}:`, error);
        }
      }
    }
  }
}