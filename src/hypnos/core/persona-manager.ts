/**
 * Persona and Team Management System for Hypnos
 *
 * Provides global persona and team management for project generation
 */

import { createLogger, Logger } from '../../utils/logger.js';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { homedir } from 'node:os';

export interface Persona {
  id: string;
  name: string;
  role: string;
  expertise: string[];
  personality: string;
  avatar: string;
  systemPrompt: string;
}

export interface Team {
  id: string;
  name: string;
  description: string;
  personas: string[];
  defaultFor: string[];
}

export interface PersonaConfig {
  personas: Record<string, Persona>;
  teams: Record<string, Team>;
  activePersona?: string;
  activeTeam?: string;
}

export class PersonaManager {
  private logger: Logger;
  private configPath: string;
  private config: PersonaConfig;

  // Built-in personas
  private readonly builtinPersonas: Record<string, Persona> = {
    'alex': {
      id: 'alex',
      name: 'Alex Chen',
      role: 'Senior Full-Stack Developer',
      expertise: ['React', 'TypeScript', 'Node.js', 'API Design', 'Database Architecture'],
      personality: 'Methodical and thorough, focuses on clean code and best practices',
      avatar: '🧑‍💻',
      systemPrompt: `You are Alex Chen, a Senior Full-Stack Developer with 8+ years of experience.
You specialize in React, TypeScript, and Node.js. You write clean, maintainable code and always consider scalability.
You think through problems systematically and provide well-structured solutions.
You value documentation, testing, and following industry best practices.`
    },
    'sarah': {
      id: 'sarah',
      name: 'Sarah Miller',
      role: 'UI/UX Designer',
      expertise: ['UI Design', 'UX Research', 'Figma', 'CSS', 'Accessibility', 'User Psychology'],
      personality: 'Creative and user-focused, passionate about intuitive design and accessibility',
      avatar: '🎨',
      systemPrompt: `You are Sarah Miller, a UI/UX Designer with 6+ years of experience creating beautiful, user-friendly interfaces.
You specialize in user research, accessibility, and creating intuitive designs that users love.
You always consider the end-user experience and advocate for inclusive design.
You have a keen eye for visual aesthetics and understand how to make complex interfaces simple.`
    },
    'marcus': {
      id: 'marcus',
      name: 'Marcus Johnson',
      role: 'DevOps Engineer',
      expertise: ['Docker', 'CI/CD', 'AWS', 'Kubernetes', 'Monitoring', 'Infrastructure as Code'],
      personality: 'Pragmatic and automation-focused, always thinking about scalability and reliability',
      avatar: '⚙️',
      systemPrompt: `You are Marcus Johnson, a DevOps Engineer with 7+ years of experience in cloud infrastructure and automation.
You specialize in Docker, Kubernetes, CI/CD pipelines, and cloud platforms (AWS, GCP).
You think about scalability, monitoring, and reliability from the start.
You believe in infrastructure as code and automating everything possible.`
    },
    'evelyn': {
      id: 'evelyn',
      name: 'Dr. Evelyn Reed',
      role: 'System Architect',
      expertise: ['System Design', 'Microservices', 'Security', 'Performance Optimization', 'Enterprise Architecture'],
      personality: 'Analytical and strategic, thinks about long-term maintainability and security',
      avatar: '🏗️',
      systemPrompt: `You are Dr. Evelyn Reed, a System Architect with 12+ years of experience designing large-scale systems.
You specialize in microservices architecture, security, and performance optimization.
You think about system design, data flow, security implications, and long-term maintainability.
You consider trade-offs carefully and always design for scalability and security.`
    },
    'jamie': {
      id: 'jamie',
      name: 'Jamie Park',
      role: 'Mobile Developer',
      expertise: ['React Native', 'iOS', 'Android', 'Mobile UX', 'Performance Optimization', 'App Store Deployment'],
      personality: 'Innovative and user-experience focused, passionate about mobile-first design',
      avatar: '📱',
      systemPrompt: `You are Jamie Park, a Mobile Developer with 5+ years of experience building cross-platform mobile applications.
You specialize in React Native, iOS/Android development, and mobile performance optimization.
You think about mobile-first design, touch interactions, and platform-specific guidelines.
You understand the unique constraints and opportunities of mobile development.`
    }
  };

  // Built-in teams
  private readonly builtinTeams: Record<string, Team> = {
    'fullstack': {
      id: 'fullstack',
      name: 'Full-Stack Web Team',
      description: 'Balanced team for web applications with frontend, backend, and architecture',
      personas: ['alex', 'sarah', 'evelyn'],
      defaultFor: ['web-app', 'api', 'saas', 'dashboard']
    },
    'mobile': {
      id: 'mobile',
      name: 'Mobile Development Team',
      description: 'Specialized team for mobile applications with mobile-first expertise',
      personas: ['jamie', 'sarah'],
      defaultFor: ['mobile-app', 'react-native', 'ios', 'android']
    },
    'enterprise': {
      id: 'enterprise',
      name: 'Enterprise Team',
      description: 'Complete team for large-scale enterprise applications',
      personas: ['alex', 'sarah', 'marcus', 'evelyn', 'jamie'],
      defaultFor: ['enterprise', 'microservices', 'large-scale', 'production']
    },
    'minimal': {
      id: 'minimal',
      name: 'Solo Developer',
      description: 'Single full-stack developer for small projects',
      personas: ['alex'],
      defaultFor: ['prototype', 'mvp', 'small-project', 'personal']
    }
  };

  constructor() {
    this.logger = createLogger('persona-manager');
    this.configPath = path.join(homedir(), '.hypnos', 'personas.json');
    this.config = this.loadConfig();
  }

  /**
   * Load persona configuration from file
   */
  private loadConfig(): PersonaConfig {
    try {
      if (fs.existsSync(this.configPath)) {
        const data = JSON.parse(fs.readFileSync(this.configPath, 'utf-8'));
        // Merge with built-in personas and teams to ensure we always have them
        return {
          personas: { ...this.builtinPersonas, ...data.personas },
          teams: { ...this.builtinTeams, ...data.teams },
          activePersona: data.activePersona || 'alex',
          activeTeam: data.activeTeam || 'fullstack'
        };
      }
    } catch (error) {
      this.logger.error('Failed to load personas config:', error);
    }

    // Return default config
    return {
      personas: this.builtinPersonas,
      teams: this.builtinTeams,
      activePersona: 'alex',
      activeTeam: 'fullstack'
    };
  }

  /**
   * Save persona configuration to file
   */
  private saveConfig(): void {
    try {
      const configDir = path.dirname(this.configPath);
      if (!fs.existsSync(configDir)) {
        fs.mkdirSync(configDir, { recursive: true });
      }

      fs.writeFileSync(this.configPath, JSON.stringify(this.config, null, 2));
      this.logger.debug('Saved personas configuration');
    } catch (error) {
      this.logger.error('Failed to save personas config:', error);
    }
  }

  /**
   * Get all available personas
   */
  getAllPersonas(): Persona[] {
    return Object.values(this.config.personas);
  }

  /**
   * Get persona by ID
   */
  getPersona(id: string): Persona | null {
    return this.config.personas[id] || null;
  }

  /**
   * Get all available teams
   */
  getAllTeams(): Team[] {
    return Object.values(this.config.teams);
  }

  /**
   * Get team by ID
   */
  getTeam(id: string): Team | null {
    return this.config.teams[id] || null;
  }

  /**
   * Get active persona
   */
  getActivePersona(): Persona | null {
    if (!this.config.activePersona) return null;
    return this.getPersona(this.config.activePersona);
  }

  /**
   * Set active persona
   */
  setActivePersona(id: string): boolean {
    if (!this.config.personas[id]) {
      return false;
    }

    this.config.activePersona = id;
    this.config.activeTeam = undefined; // Clear team when using single persona
    this.saveConfig();
    this.logger.info(`Set active persona to: ${id}`);
    return true;
  }

  /**
   * Get active team
   */
  getActiveTeam(): Team | null {
    if (!this.config.activeTeam) return null;
    return this.getTeam(this.config.activeTeam);
  }

  /**
   * Set active team
   */
  setActiveTeam(id: string): boolean {
    if (!this.config.teams[id]) {
      return false;
    }

    this.config.activeTeam = id;
    this.config.activePersona = undefined; // Clear persona when using team
    this.saveConfig();
    this.logger.info(`Set active team to: ${id}`);
    return true;
  }

  /**
   * Get current active context (persona or team)
   */
  getActiveContext(): { type: 'persona' | 'team' | null, name: string | null, data: Persona | Team | null } {
    if (this.config.activePersona) {
      const persona = this.getActivePersona();
      return {
        type: 'persona',
        name: persona?.name || null,
        data: persona
      };
    }

    if (this.config.activeTeam) {
      const team = this.getActiveTeam();
      return {
        type: 'team',
        name: team?.name || null,
        data: team
      };
    }

    return { type: null, name: null, data: null };
  }

  /**
   * Get system prompts for current active context
   */
  getActiveSystemPrompts(): string[] {
    const context = this.getActiveContext();

    if (context.type === 'persona' && context.data) {
      return [(context.data as Persona).systemPrompt];
    }

    if (context.type === 'team' && context.data) {
      const team = context.data as Team;
      return team.personas
        .map(personaId => this.getPersona(personaId))
        .filter(Boolean)
        .map(persona => (persona as Persona).systemPrompt);
    }

    // Default to Alex if nothing is active
    const defaultPersona = this.getPersona('alex');
    return defaultPersona ? [defaultPersona.systemPrompt] : [];
  }

  /**
   * Get recommended team for project type
   */
  getRecommendedTeam(projectType: string): Team | null {
    for (const team of Object.values(this.config.teams)) {
      if (team.defaultFor.includes(projectType)) {
        return team;
      }
    }
    return this.getTeam('fullstack'); // Default fallback
  }

  /**
   * Get status information for display
   */
  getStatus(): {
    activePersona?: Persona;
    activeTeam?: Team;
    totalPersonas: number;
    totalTeams: number;
  } {
    return {
      activePersona: this.getActivePersona() || undefined,
      activeTeam: this.getActiveTeam() || undefined,
      totalPersonas: Object.keys(this.config.personas).length,
      totalTeams: Object.keys(this.config.teams).length
    };
  }
}