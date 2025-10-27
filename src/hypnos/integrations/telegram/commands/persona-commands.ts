/**
 * Persona and Team Commands for Hypnos Telegram Bot
 *
 * Handles persona selection, team management, and integration
 * with project generation workflow
 */

import { TelegramMessage } from '../bot.js';
import { PersonaManager } from '../../../core/persona-manager.js';
import { createLogger, Logger } from '../../../utils/logger.js';

export class PersonaCommands {
  private logger: Logger;

  constructor(
    private bot: any,
    private personaManager: PersonaManager
  ) {
    this.logger = createLogger('persona-commands');
  }

  /**
   * Handle /personas command - List all available personas
   */
  async listPersonas(msg: TelegramMessage): Promise<void> {
    const chatId = msg.chat.id;
    const userId = msg.from.id.toString();

    try {
      const personas = this.personaManager.getAllPersonas();
      const activePersona = this.personaManager.getActivePersona();
      const activeContext = this.personaManager.getActiveContext();

      let message = `🎭 *Available Personas*\\n\\n`;

      // Show current active context
      if (activeContext.type === 'persona') {
        message += `🟢 *Active Persona:* ${activePersona?.avatar} ${activePersona?.name}\\n`;
        message += `📝 *Role:* ${activePersona?.role}\\n\\n`;
      } else if (activeContext.type === 'team') {
        message += `🟢 *Currently using team:* ${activeContext.name}\\n`;
        message += `Use \`/persona use <name>\` to switch to single persona\\n\\n`;
      } else {
        message += `⚪ *No active persona selected*\\n\\n`;
      }

      // List all personas
      message += `📋 *All Personas:*\\n\\n`;

      personas.forEach((persona, index) => {
        const isActive = activePersona?.id === persona.id;
        const statusEmoji = isActive ? '🟢' : '⚪';

        message += `${statusEmoji} ${persona.avatar} *${persona.name}*\\n`;
        message += `   📌 ${persona.role}\\n`;
        message += `   🔧 ${persona.expertise.slice(0, 3).join(', ')}${persona.expertise.length > 3 ? '...' : ''}\\n`;
        message += `   💭 ${persona.personality}\\n\\n`;
      });

      message += `🎮 *Commands:*\\n`;
      message += `• \`/persona use <name>\` - Set active persona\\n`;
      message += `• \`/personas\` - Show this list\\n`;
      message += `• \`/teams\` - View available teams\\n`;

      await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });

    } catch (error) {
      this.logger.error('List personas command failed:', error);
      await this.bot.sendMessage(chatId,
        '❌ *Failed to load personas*\\n\\nPlease try again.',
        { parse_mode: 'Markdown' }
      );
    }
  }

  /**
   * Handle /persona use command - Set active persona
   */
  async usePersona(msg: TelegramMessage, args: string[]): Promise<void> {
    const chatId = msg.chat.id;

    try {
      if (args.length === 0) {
        const activePersona = this.personaManager.getActivePersona();
        const activeContext = this.personaManager.getActiveContext();

        let message = `🎭 *Persona Selection*\\n\\n`;

        if (activeContext.type === 'persona' && activePersona) {
          message += `🟢 *Current Persona:* ${activePersona.avatar} ${activePersona.name}\\n`;
          message += `📝 *Role:* ${activePersona.role}\\n`;
          message += `🔧 *Expertise:* ${activePersona.expertise.join(', ')}\\n\\n`;
        } else if (activeContext.type === 'team') {
          message += `ℹ️ *Currently using team:* ${activeContext.name}\\n`;
          message += `Use \`/persona use <name>\` to switch to single persona\\n\\n`;
        } else {
          message += `⚪ *No active persona*\\n\\n`;
        }

        message += `📋 *Available Personas:*\\n`;
        this.personaManager.getAllPersonas().forEach(persona => {
          message += `• ${persona.avatar} ${persona.name} (\`${persona.id}\`)\\n`;
        });

        message += `\\n*Usage:* \`/persona use <persona-id-or-name>\`\\n\\n`;
        message += `*Examples:*\\n`;
        message += `• \`/persona use alex\`\\n`;
        message += `• \`/persona use sarah\`\\n`;
        message += `• \`/persona use Alex Chen\``;

        await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
        return;
      }

      const personaIdentifier = args.join(' ').toLowerCase();
      const personas = this.personaManager.getAllPersonas();

      // Find persona by ID or name
      let persona = personas.find(p => p.id === personaIdentifier);
      if (!persona) {
        persona = personas.find(p => p.name.toLowerCase().includes(personaIdentifier));
      }

      if (!persona) {
        await this.bot.sendMessage(chatId,
          `❌ *Persona Not Found*\\n\\nCouldn't find persona: "${args.join(' ')}"\\n\\n` +
          `Use \`/personas\` to see available personas.`,
          { parse_mode: 'Markdown' }
        );
        return;
      }

      // Set as active persona
      const success = this.personaManager.setActivePersona(persona.id);

      if (success) {
        await this.bot.sendMessage(chatId,
          `✅ *Persona Activated*\\n\\n` +
          `🎭 *Active Persona:* ${persona.avatar} ${persona.name}\\n` +
          `📝 *Role:* ${persona.role}\\n` +
          `🔧 *Expertise:* ${persona.expertise.join(', ')}\\n\\n` +
          `🚀 *Ready to create projects with ${persona.name}!*\\n` +
          `Use \`/create "your project idea"\` to start building.`,
          { parse_mode: 'Markdown' }
        );
      } else {
        await this.bot.sendMessage(chatId,
          `❌ *Failed to activate persona*\\n\\nPlease try again.`,
          { parse_mode: 'Markdown' }
        );
      }

    } catch (error) {
      this.logger.error('Use persona command failed:', error);
      await this.bot.sendMessage(chatId,
        '❌ *Failed to set persona*\\n\\nPlease try again.',
        { parse_mode: 'Markdown' }
      );
    }
  }

  /**
   * Handle /teams command - List all available teams
   */
  async listTeams(msg: TelegramMessage): Promise<void> {
    const chatId = msg.chat.id;

    try {
      const teams = this.personaManager.getAllTeams();
      const activeTeam = this.personaManager.getActiveTeam();
      const activeContext = this.personaManager.getActiveContext();

      let message = `👥 *Available Teams*\\n\\n`;

      // Show current active context
      if (activeContext.type === 'team') {
        message += `🟢 *Active Team:* ${activeTeam?.name}\\n`;
        message += `📝 *Description:* ${activeTeam?.description}\\n`;

        if (activeTeam) {
          const teamMembers = activeTeam.personas
            .map(personaId => this.personaManager.getPersona(personaId))
            .filter(Boolean)
            .map(persona => `${persona?.avatar} ${persona?.name}`)
            .join(', ');
          message += `👥 *Members:* ${teamMembers}\\n\\n`;
        }
      } else if (activeContext.type === 'persona') {
        message += `🟢 *Currently using persona:* ${activeContext.name}\\n`;
        message += `Use \`/team use <name>\` to switch to team\\n\\n`;
      } else {
        message += `⚪ *No active team selected*\\n\\n`;
      }

      // List all teams
      message += `📋 *All Teams:*\\n\\n`;

      teams.forEach((team, index) => {
        const isActive = activeTeam?.id === team.id;
        const statusEmoji = isActive ? '🟢' : '⚪';

        message += `${statusEmoji} *${team.name}*\\n`;
        message += `   📝 ${team.description}\\n`;

        const teamMembers = team.personas
          .map(personaId => this.personaManager.getPersona(personaId))
          .filter(Boolean)
          .map(persona => `${persona?.avatar}`)
          .join(' ');
        message += `   👥 ${teamMembers}\\n`;

        if (team.defaultFor.length > 0) {
          message += `   🎯 Best for: ${team.defaultFor.join(', ')}\\n`;
        }
        message += '\\n';
      });

      message += `🎮 *Commands:*\\n`;
      message += `• \`/team use <name>\` - Set active team\\n`;
      message += `• \`/teams\` - Show this list\\n`;
      message += `• \`/personas\` - View available personas\\n`;

      await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });

    } catch (error) {
      this.logger.error('List teams command failed:', error);
      await this.bot.sendMessage(chatId,
        '❌ *Failed to load teams*\\n\\nPlease try again.',
        { parse_mode: 'Markdown' }
      );
    }
  }

  /**
   * Handle /team use command - Set active team
   */
  async useTeam(msg: TelegramMessage, args: string[]): Promise<void> {
    const chatId = msg.chat.id;

    try {
      if (args.length === 0) {
        const activeTeam = this.personaManager.getActiveTeam();
        const activeContext = this.personaManager.getActiveContext();

        let message = `👥 *Team Selection*\\n\\n`;

        if (activeContext.type === 'team' && activeTeam) {
          message += `🟢 *Current Team:* ${activeTeam.name}\\n`;
          message += `📝 *Description:* ${activeTeam.description}\\n`;

          const teamMembers = activeTeam.personas
            .map(personaId => this.personaManager.getPersona(personaId))
            .filter(Boolean)
            .map(persona => `${persona?.avatar} ${persona?.name}`)
            .join(', ');
          message += `👥 *Members:* ${teamMembers}\\n\\n`;
        } else if (activeContext.type === 'persona') {
          message += `ℹ️ *Currently using persona:* ${activeContext.name}\\n`;
          message += `Use \`/team use <name>\` to switch to team\\n\\n`;
        } else {
          message += `⚪ *No active team*\\n\\n`;
        }

        message += `📋 *Available Teams:*\\n`;
        this.personaManager.getAllTeams().forEach(team => {
          message += `• *${team.name}* (\`${team.id}\`) - ${team.description}\\n`;
        });

        message += `\\n*Usage:* \`/team use <team-id-or-name>\`\\n\\n`;
        message += `*Examples:*\\n`;
        message += `• \`/team use fullstack\`\\n`;
        message += `• \`/team use mobile\`\\n`;
        message += `• \`/team use enterprise\``;

        await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
        return;
      }

      const teamIdentifier = args.join(' ').toLowerCase();
      const teams = this.personaManager.getAllTeams();

      // Find team by ID or name
      let team = teams.find(t => t.id === teamIdentifier);
      if (!team) {
        team = teams.find(t => t.name.toLowerCase().includes(teamIdentifier));
      }

      if (!team) {
        await this.bot.sendMessage(chatId,
          `❌ *Team Not Found*\\n\\nCouldn't find team: "${args.join(' ')}"\\n\\n` +
          `Use \`/teams\` to see available teams.`,
          { parse_mode: 'Markdown' }
        );
        return;
      }

      // Set as active team
      const success = this.personaManager.setActiveTeam(team.id);

      if (success) {
        const teamMembers = team.personas
          .map(personaId => this.personaManager.getPersona(personaId))
          .filter(Boolean)
          .map(persona => `${persona?.avatar} ${persona?.name}`)
          .join(', ');

        await this.bot.sendMessage(chatId,
          `✅ *Team Activated*\\n\\n` +
          `👥 *Active Team:* ${team.name}\\n` +
          `📝 *Description:* ${team.description}\\n` +
          `🎭 *Members:* ${teamMembers}\\n\\n` +
          `🚀 *Ready to create projects with your team!*\\n` +
          `Use \`/create "your project idea"\` to start building.`,
          { parse_mode: 'Markdown' }
        );
      } else {
        await this.bot.sendMessage(chatId,
          `❌ *Failed to activate team*\\n\\nPlease try again.`,
          { parse_mode: 'Markdown' }
        );
      }

    } catch (error) {
      this.logger.error('Use team command failed:', error);
      await this.bot.sendMessage(chatId,
        '❌ *Failed to set team*\\n\\nPlease try again.',
        { parse_mode: 'Markdown' }
      );
    }
  }

  /**
   * Get current context for project generation
   */
  getProjectGenerationContext(): {
    systemPrompts: string[];
    contextDescription: string;
    personaNames: string[];
  } {
    const activeContext = this.personaManager.getActiveContext();
    const systemPrompts = this.personaManager.getActiveSystemPrompts();

    if (activeContext.type === 'persona' && activeContext.data) {
      const persona = activeContext.data as any;
      return {
        systemPrompts,
        contextDescription: `${persona.avatar} Working with ${persona.name} (${persona.role})`,
        personaNames: [persona.name]
      };
    }

    if (activeContext.type === 'team' && activeContext.data) {
      const team = activeContext.data as any;
      const personaNames = team.personas
        .map(personaId => this.personaManager.getPersona(personaId))
        .filter(Boolean)
        .map(persona => (persona as any).name);

      return {
        systemPrompts,
        contextDescription: `👥 Working with ${team.name}: ${personaNames.join(', ')}`,
        personaNames
      };
    }

    // Default fallback
    const defaultPersona = this.personaManager.getPersona('alex');
    if (defaultPersona) {
      return {
        systemPrompts: [defaultPersona.systemPrompt],
        contextDescription: `${defaultPersona.avatar} Working with ${defaultPersona.name} (${defaultPersona.role})`,
        personaNames: [defaultPersona.name]
      };
    }

    return {
      systemPrompts: [],
      contextDescription: '🤖 Working with AI assistant',
      personaNames: ['AI Assistant']
    };
  }
}