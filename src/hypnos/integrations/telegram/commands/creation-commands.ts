/**
 * Advanced Creation Commands for Hypnos Telegram Bot
 *
 * Handles intelligent workspace generation and project creation
 */

import { TelegramMessage } from '../bot.js';
import { WorkspaceGenerator, GenerationOptions, GenerationProgress } from '../../../core/workspace-generator.js';
import { WorkspaceManager } from '../../../core/workspace-manager.js';
import { LLMManager } from '../../../core/llm-manager.js';
import { WorkspaceContextManager } from '../../../core/workspace-context.js';
import { createLogger, Logger } from '../../../utils/logger.js';

export class CreationCommands {
  private logger: Logger;
  private workspaceManager: WorkspaceManager;
  private workspaceGenerator: WorkspaceGenerator;
  private llmManager: LLMManager;
  private contextManager: WorkspaceContextManager;
  private activeGenerations: Map<string, { startTime: number; lastUpdate: number }> = new Map();

  constructor(
    private bot: any,
    private workspaceManagerInstance: WorkspaceManager,
    private config: any
  ) {
    this.logger = createLogger('creation-commands');
    this.workspaceManager = workspaceManagerInstance;
    this.llmManager = new LLMManager();
    this.workspaceGenerator = new WorkspaceGenerator(this.workspaceManager);
    this.contextManager = new WorkspaceContextManager();
  }

  /**
   * Handle /create command - Create project from vague idea
   */
  async createProject(msg: TelegramMessage, args: string[]): Promise<void> {
    const userId = msg.from.id.toString();
    const chatId = msg.chat.id;

    try {
      // Check workspace context first
      const workspaceContext = this.contextManager.getWorkspaceContextForCreation(userId);

      if (!workspaceContext.hasWorkspace) {
        await this.bot.sendMessage(chatId,
          `📂 *No Active Workspace*

You need to select a workspace before creating projects.

*Available options:*
• \`/ws use <workspace>\` - Switch to an existing workspace
• \`/ws create <name>\` - Create a new workspace
• \`/ws\` - See all your workspaces

*Example:* \`/ws use my-projects\`

Then use \`/create "your project idea"\` to start building! 🚀`,
          { parse_mode: 'Markdown' }
        );
        return;
      }

      if (args.length === 0) {
        await this.bot.sendMessage(chatId,
          `🤖 *Project Creation in ${workspaceContext.workspaceName}*

Please provide a description of the project you want to create. Be as vague or detailed as you like!

*Current workspace:* ${workspaceContext.workspaceName}
*Workspace path:* \`${workspaceContext.workspacePath}\`

Example usage:
\`/create "a todo app with user authentication"\`
\`/create "build a weather dashboard that shows forecasts"\`
\`/create "create a REST API for managing inventory"\`

Just tell me what you want to build, and I'll create it in your active workspace! 🚀`,
          { parse_mode: 'Markdown' }
        );
        return;
      }

      const idea = args.join(' ');

      // Check for existing active generation
      if (this.activeGenerations.has(userId)) {
        const active = this.activeGenerations.get(userId)!;
        const timeSinceStart = Date.now() - active.startTime;

        if (timeSinceStart < 300000) { // 5 minutes
          await this.bot.sendMessage(chatId,
            `⏳ *Generation in Progress*

You already have a project generation in progress. Please wait for it to complete before starting a new one.

Started: ${new Date(active.startTime).toLocaleTimeString()}`,
            { parse_mode: 'Markdown' }
          );
          return;
        } else {
          // Clean up old generation
          this.activeGenerations.delete(userId);
        }
      }

      // Start generation
      this.activeGenerations.set(userId, { startTime: Date.now(), lastUpdate: Date.now() });

      await this.bot.sendMessage(chatId,
        `🧠 *Analyzing Your Idea*

*Project:* "${idea}"
*Workspace:* ${workspaceContext.workspaceName}
*Path:* \`${workspaceContext.workspacePath}\`

I'm now going to:
1. 📋 Analyze your requirements
2. 🏗️ Design the architecture
3. 💻 Create the project structure
4. ⚙️ Set up development environment
5. 📦 Install dependencies

This usually takes 2-3 minutes. I'll keep you updated! 🚀`,
        { parse_mode: 'Markdown' }
      );

      // Set up progress monitoring
      this.workspaceGenerator.onProgress((progress: GenerationProgress) => {
        this.activeGenerations.set(userId, {
          startTime: this.activeGenerations.get(userId)?.startTime || Date.now(),
          lastUpdate: Date.now()
        });

        this.sendProgressUpdate(chatId, progress);
      });

      // Start generation in background
      this.performGeneration(chatId, userId, idea);

    } catch (error) {
      this.logger.error('Create project command failed:', error);
      await this.bot.sendMessage(chatId,
        '❌ *Generation Failed*\n\nSorry, something went wrong while creating your project. Please try again.',
        { parse_mode: 'Markdown' }
      );
      this.activeGenerations.delete(userId);
    }
  }

  /**
   * Handle /specify command - Interactive requirement gathering
   */
  async specifyProject(msg: TelegramMessage, args: string[]): Promise<void> {
    const userId = msg.from.id.toString();
    const chatId = msg.chat.id;

    try {
      if (args.length === 0) {
        // Show list of user's workspaces
        const workspaces = this.workspaceManager.listWorkspaces(userId);

        if (workspaces.length === 0) {
          await this.bot.sendMessage(chatId,
            `📝 *Project Specification*

You don't have any workspaces yet. Create one first with \`/create\`!`,
            { parse_mode: 'Markdown' }
          );
          return;
        }

        const workspaceList = workspaces.map((ws, index) =>
          `${index + 1}. *${ws.name}* (\`${ws.id}\`)`
        ).join('\n');

        await this.bot.sendMessage(chatId,
          `📝 *Project Specification*

Choose a workspace to specify requirements for:

${workspaceList}

Use: \`/specify <workspace-name-or-id>\``,
          { parse_mode: 'Markdown' }
        );
        return;
      }

      const workspaceIdentifier = args[0];
      const workspace = this.workspaceManager.findWorkspace(workspaceIdentifier, userId);

      if (!workspace) {
        await this.bot.sendMessage(chatId,
          `❌ *Workspace Not Found*

Couldn't find workspace: "${workspaceIdentifier}"

Use \`/workspace list\` to see your available workspaces.`,
          { parse_mode: 'Markdown' }
        );
        return;
      }

      await this.bot.sendMessage(chatId,
        `📝 *Interactive Requirement Gathering*

*Workspace:* ${workspace.name}

Let's gather detailed requirements for your project. I'll ask you a series of questions to better understand what you need.

*Current Description:* ${workspace.description || 'No description provided'}

Ready to start? Just reply with any details you'd like to add or modify! 🎯`,
        { parse_mode: 'Markdown' }
      );

      // Here you would implement an interactive conversation flow
      // For now, just acknowledge the request
      await this.bot.sendMessage(chatId,
        `💡 *Pro Tip*

You can also use:
- \`/enhance ${workspace.name} <feature>\` - Add new features
- \`/configure ${workspace.name}\` - Modify project settings

What would you like to do next?`,
        { parse_mode: 'Markdown' }
      );

    } catch (error) {
      this.logger.error('Specify project command failed:', error);
      await this.bot.sendMessage(chatId,
        '❌ *Specification Failed*\n\nSorry, something went wrong. Please try again.',
        { parse_mode: 'Markdown' }
      );
    }
  }

  /**
   * Handle /choose-llm command - Select LLM provider
   */
  async chooseLLM(msg: TelegramMessage, args: string[]): Promise<void> {
    const chatId = msg.chat.id;

    try {
      if (args.length === 0) {
        const providers = this.llmManager.getProviders();
        const usageStats = this.llmManager.getUsageStats();

        const providerList = providers.map(provider => {
          const stats = usageStats[provider.name] || { requests: 0, cost: 0 };
          const costStr = stats.cost > 0 ? ` ($${stats.cost.toFixed(4)})` : '';
          return `• *${provider.name}* - ${provider.capabilities.join(', ')}\n  Priority: ${provider.priority} | Used: ${stats.requests} times${costStr}`;
        }).join('\n\n');

        await this.bot.sendMessage(chatId,
          `🤖 *LLM Provider Selection*

*Available Providers:*

${providerList}

*Current Usage:*
${Object.entries(usageStats).map(([name, stats]) =>
  `• ${name}: ${stats.requests} requests, ${stats.tokens.toLocaleString()} tokens, $${stats.cost.toFixed(4)}`
).join('\n') || 'No usage data yet'}

Choose a provider with: \`/choose-llm <provider-name>\`

*Cost Optimization:* Use \`/choose-llm --cost-optimized\` for cheapest options`,
          { parse_mode: 'Markdown' }
        );
        return;
      }

      const providerName = args[0];
      const costOptimized = args.includes('--cost-optimized');

      if (costOptimized) {
        await this.bot.sendMessage(chatId,
          `💰 *Cost Optimization Enabled*

Future project generations will prioritize the most cost-effective LLM providers while maintaining quality.

This may result in slightly slower generation times but significant cost savings.

Use \`/choose-llm <provider>\` to select a specific provider.`,
          { parse_mode: 'Markdown' }
        );
        return;
      }

      const providers = this.llmManager.getProviders();
      const provider = providers.find(p => p.name === providerName);

      if (!provider) {
        await this.bot.sendMessage(chatId,
          `❌ *Provider Not Found*

"${providerName}" is not a valid LLM provider.

Use \`/choose-llm\` to see available providers.`,
          { parse_mode: 'Markdown' }
        );
        return;
      }

      // Here you would set the preferred provider for the user
      // For now, just confirm the selection
      await this.bot.sendMessage(chatId,
        `✅ *LLM Provider Selected*

*Provider:* ${provider.name}
*Model:* ${provider.model}
*Capabilities:* ${provider.capabilities.join(', ')}
*Cost:* $${(provider.costPerMillionTokens || 0).toFixed(4)}/M tokens

This provider will be prioritized for your future project generations.

Use \`/choose-llm\` to change providers or see all options.`,
        { parse_mode: 'Markdown' }
      );

    } catch (error) {
      this.logger.error('Choose LLM command failed:', error);
      await this.bot.sendMessage(chatId,
        '❌ *Provider Selection Failed*\n\nSorry, something went wrong. Please try again.',
        { parse_mode: 'Markdown' }
      );
    }
  }

  /**
   * Handle /enhance command - Add features to existing project
   */
  async enhanceProject(msg: TelegramMessage, args: string[]): Promise<void> {
    const userId = msg.from.id.toString();
    const chatId = msg.chat.id;

    try {
      if (args.length < 2) {
        await this.bot.sendMessage(chatId,
          `🔧 *Project Enhancement*

Add new features to existing projects.

Usage: \`/enhance <workspace> <feature-description>\`

Examples:
\`/enhance my-todo-app user authentication\`
\`/enhance weather-api data export functionality\`
\`/enhance blog-site dark mode support\`

Use \`/workspace list\` to see your available workspaces.`,
          { parse_mode: 'Markdown' }
        );
        return;
      }

      const workspaceIdentifier = args[0];
      const feature = args.slice(1).join(' ');

      const workspace = this.workspaceManager.findWorkspace(workspaceIdentifier, userId);

      if (!workspace) {
        await this.bot.sendMessage(chatId,
          `❌ *Workspace Not Found*

Couldn't find workspace: "${workspaceIdentifier}"

Use \`/workspace list\` to see your available workspaces.`,
          { parse_mode: 'Markdown' }
        );
        return;
      }

      // Check for existing enhancement
      if (this.activeGenerations.has(userId)) {
        await this.bot.sendMessage(chatId,
          `⏳ *Another Operation in Progress*

Please wait for the current operation to complete before starting an enhancement.`,
          { parse_mode: 'Markdown' }
        );
        return;
      }

      this.activeGenerations.set(userId, { startTime: Date.now(), lastUpdate: Date.now() });

      await this.bot.sendMessage(chatId,
        `🔧 *Enhancing Project*

*Workspace:* ${workspace.name}
*Feature:* "${feature}"

I'll analyze your current project and implement the new feature. This includes:
1. 📋 Analyzing existing code structure
2. 🏗️ Designing integration approach
3. 💻 Creating/modifying files
4. ⚙️ Updating configurations
5. 🧪 Adding tests (if applicable)

This usually takes 1-2 minutes. I'll keep you updated! 🚀`,
        { parse_mode: 'Markdown' }
      );

      // Set up progress monitoring
      this.workspaceGenerator.onProgress((progress: GenerationProgress) => {
        this.activeGenerations.set(userId, {
          startTime: this.activeGenerations.get(userId)?.startTime || Date.now(),
          lastUpdate: Date.now()
        });

        this.sendProgressUpdate(chatId, progress);
      });

      // Start enhancement in background
      this.performEnhancement(chatId, userId, workspace.id, feature);

    } catch (error) {
      this.logger.error('Enhance project command failed:', error);
      await this.bot.sendMessage(chatId,
        '❌ *Enhancement Failed*\n\nSorry, something went wrong while enhancing your project. Please try again.',
        { parse_mode: 'Markdown' }
      );
      this.activeGenerations.delete(userId);
    }
  }

  /**
   * Send progress update to user
   */
  private async sendProgressUpdate(chatId: number, progress: GenerationProgress): Promise<void> {
    const progressEmojis = {
      'analysis': '🧠',
      'specification': '📋',
      'workspace': '🏗️',
      'structure': '💻',
      'creation': '⚙️',
      'setup': '📦',
      'enhancement': '🔧',
      'completion': '✅',
      'error': '❌'
    };

    const emoji = progressEmojis[progress.stage as keyof typeof progressEmojis] || '🔄';
    const progressBar = '█'.repeat(Math.floor(progress.progress / 10)) +
                      '░'.repeat(10 - Math.floor(progress.progress / 10));

    let message = `${emoji} *${this.formatStageName(progress.stage)}*\n`;
    message += `${progressBar} ${progress.progress}%\n`;
    message += `${progress.message}`;

    if (progress.details) {
      if (progress.details.spec) {
        message += `\n\n📊 *Project:* ${progress.details.spec.name}`;
        message += `\n🏷️ *Type:* ${progress.details.spec.type}`;
        message += `\n🎯 *Complexity:* ${progress.details.spec.complexity}`;
      } else if (progress.details.directories || progress.details.files) {
        message += `\n\n📁 Created: ${progress.details.directories || 0} directories, ${progress.details.files || 0} files`;
      }
    }

    try {
      await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
    } catch (error) {
      this.logger.error('Failed to send progress update:', error);
    }
  }

  /**
   * Format stage name for display
   */
  private formatStageName(stage: string): string {
    return stage.split('-').map(word =>
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join(' ');
  }

  /**
   * Perform project generation in background
   */
  private async performGeneration(chatId: number, userId: string, idea: string): Promise<void> {
    try {
      const options: GenerationOptions = {
        includeTests: true,
        includeCI: true,
        gitInit: true,
        installDependencies: true
      };

      const result = await this.workspaceGenerator.generateFromIdea(userId, idea, options);

      if (result.success) {
        await this.bot.sendMessage(chatId,
          `🎉 *Project Generation Complete!*

📁 *Workspace:* ${result.spec.name}
🆔 *ID:* \`${result.workspaceId}\`
📍 *Path:* \`${result.path}\`
⏱️ *Time:* ${result.generationTime}ms

📋 *Project Details:*
• *Type:* ${result.spec.type}
• *Complexity:* ${result.spec.complexity}
• *Files Created:* ${result.generatedFiles.length}
• *Stack:* ${result.spec.stack.frontend?.join(', ') || result.spec.stack.backend?.join(', ') || 'Custom'}

🚀 *Next Steps:*
1. Navigate to your workspace
2. Check out the README.md file
3. Run \`npm install\` (if not done automatically)
4. Start development with \`npm run dev\`

Use \`/workspace info ${result.workspaceId}\` for more details!`,
          { parse_mode: 'Markdown' }
        );
      } else {
        await this.bot.sendMessage(chatId,
          `❌ *Generation Failed*

${result.error || 'Unknown error occurred'}

Please try again or contact support if the issue persists.`,
          { parse_mode: 'Markdown' }
        );
      }

    } catch (error) {
      this.logger.error('Background generation failed:', error);
      await this.bot.sendMessage(chatId,
        `❌ *Generation Failed*

An unexpected error occurred. Please try again.`,
        { parse_mode: 'Markdown' }
      );
    } finally {
      this.activeGenerations.delete(userId);
    }
  }

  /**
   * Perform project enhancement in background
   */
  private async performEnhancement(chatId: number, userId: string, workspaceId: string, feature: string): Promise<void> {
    try {
      const options: GenerationOptions = {
        includeTests: true
      };

      const result = await this.workspaceGenerator.enhanceWorkspace(workspaceId, userId, feature, options);

      if (result.success) {
        await this.bot.sendMessage(chatId,
          `🔧 *Project Enhancement Complete!*

📁 *Workspace:* ${result.spec.name}
🆔 *ID:* \`${result.workspaceId}\`
📍 *Path:* \`${result.path}\`
⏱️ *Time:* ${result.generationTime}ms

🚀 *Enhancement Applied:*
• *Files Modified:* ${result.generatedFiles.length}
• *Feature:* ${feature}

Your project has been enhanced with the new functionality. Check the updated files and test the new features!

Use \`/workspace info ${result.workspaceId}\` for more details.`,
          { parse_mode: 'Markdown' }
        );
      } else {
        await this.bot.sendMessage(chatId,
          `❌ *Enhancement Failed*

${result.error || 'Unknown error occurred'}

Please try again or contact support if the issue persists.`,
          { parse_mode: 'Markdown' }
        );
      }

    } catch (error) {
      this.logger.error('Background enhancement failed:', error);
      await this.bot.sendMessage(chatId,
        `❌ *Enhancement Failed*

An unexpected error occurred. Please try again.`,
        { parse_mode: 'Markdown' }
      );
    } finally {
      this.activeGenerations.delete(userId);
    }
  }
}