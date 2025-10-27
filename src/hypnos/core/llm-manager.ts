/**
 * Multi-Provider LLM Manager for Hypnos
 *
 * Supports Claude, Zlaude, OpenAI, and local models
 * with intelligent provider selection and failover
 */

import { createLogger, Logger } from '../../utils/logger.js';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { homedir } from 'node:os';

export interface LLMProvider {
  name: string;
  type: 'claude' | 'zlaude' | 'openai' | 'local';
  model: string;
  apiKey?: string;
  endpoint?: string;
  maxTokens?: number;
  temperature?: number;
  priority: number; // Lower number = higher priority
  capabilities: string[]; // 'coding', 'reasoning', 'analysis', 'fast'
  costPerMillionTokens?: number;
}

export interface LLMRequest {
  prompt: string;
  context?: string;
  maxTokens?: number;
  temperature?: number;
  preferredProvider?: string;
  requiredCapabilities?: string[];
  costOptimized?: boolean;
}

export interface LLMResponse {
  content: string;
  provider: string;
  model: string;
  tokensUsed: number;
  cost: number;
  latency: number;
  success: boolean;
  error?: string;
}

export interface ProjectSpec {
  name: string;
  description: string;
  type: 'web-app' | 'api' | 'cli' | 'library' | 'mobile' | 'desktop' | 'other';
  complexity: 'simple' | 'medium' | 'complex';
  stack: {
    frontend?: string[];
    backend?: string[];
    database?: string[];
    devops?: string[];
    testing?: string[];
  };
  features: string[];
  requirements: string[];
  architecture?: string;
  timeline?: string;
  preferredEditor?: string;
  deploymentTarget?: string;
}

export class LLMManager {
  private logger: Logger;
  private providers: Map<string, LLMProvider> = new Map();
  private configPath: string;
  private usageStats: { [provider: string]: { tokens: number; cost: number; requests: number } } = {};

  constructor() {
    this.logger = createLogger('llm-manager');
    this.configPath = path.join(homedir(), '.hypnos', 'llm-config.json');
    this.loadProviders();
    this.loadUsageStats();
  }

  /**
   * Load LLM provider configurations
   */
  private loadProviders(): void {
    try {
      const configFile = this.configPath;
      if (fs.existsSync(configFile)) {
        const config = JSON.parse(fs.readFileSync(configFile, 'utf-8'));
        config.providers?.forEach((provider: LLMProvider) => {
          this.providers.set(provider.name, provider);
        });
      } else {
        // Initialize with default providers
        this.initializeDefaultProviders();
        this.saveProviders();
      }
    } catch (error) {
      this.logger.error('Failed to load LLM providers:', error);
      this.initializeDefaultProviders();
    }
  }

  /**
   * Initialize default provider configurations
   */
  private initializeDefaultProviders(): void {
    const defaultProviders: LLMProvider[] = [
      {
        name: 'claude-sonnet',
        type: 'claude',
        model: 'claude-3-5-sonnet-20241022',
        priority: 1,
        capabilities: ['reasoning', 'coding', 'analysis'],
        costPerMillionTokens: 3.0
      },
      {
        name: 'claude-haiku',
        type: 'claude',
        model: 'claude-3-5-haiku-20241022',
        priority: 2,
        capabilities: ['fast', 'coding'],
        costPerMillionTokens: 0.25
      },
      {
        name: 'zlaude-coder',
        type: 'zlaude',
        model: 'claude-3-5-sonnet-coder',
        priority: 1,
        capabilities: ['coding', 'specialized'],
        costPerMillionTokens: 3.0
      },
      {
        name: 'gpt-4o',
        type: 'openai',
        model: 'gpt-4o',
        priority: 3,
        capabilities: ['coding', 'reasoning', 'analysis'],
        costPerMillionTokens: 5.0
      },
      {
        name: 'gpt-4o-mini',
        type: 'openai',
        model: 'gpt-4o-mini',
        priority: 4,
        capabilities: ['fast', 'coding'],
        costPerMillionTokens: 0.15
      },
      {
        name: 'local-llama',
        type: 'local',
        model: 'llama3.1:8b',
        endpoint: 'http://localhost:11434',
        priority: 5,
        capabilities: ['coding', 'reasoning'],
        costPerMillionTokens: 0.0
      }
    ];

    defaultProviders.forEach(provider => {
      this.providers.set(provider.name, provider);
    });
  }

  /**
   * Save provider configurations to file
   */
  private saveProviders(): void {
    try {
      const configDir = path.dirname(this.configPath);
      if (!fs.existsSync(configDir)) {
        fs.mkdirSync(configDir, { recursive: true });
      }

      const config = {
        providers: Array.from(this.providers.values()),
        lastUpdated: new Date().toISOString()
      };

      fs.writeFileSync(this.configPath, JSON.stringify(config, null, 2));
    } catch (error) {
      this.logger.error('Failed to save LLM providers:', error);
    }
  }

  /**
   * Load usage statistics
   */
  private loadUsageStats(): void {
    try {
      const statsPath = path.join(homedir(), '.hypnos', 'llm-usage.json');
      if (fs.existsSync(statsPath)) {
        this.usageStats = JSON.parse(fs.readFileSync(statsPath, 'utf-8'));
      }
    } catch (error) {
      this.logger.error('Failed to load usage stats:', error);
      this.usageStats = {};
    }
  }

  /**
   * Save usage statistics
   */
  private saveUsageStats(): void {
    try {
      const statsPath = path.join(homedir(), '.hypnos', 'llm-usage.json');
      fs.writeFileSync(statsPath, JSON.stringify(this.usageStats, null, 2));
    } catch (error) {
      this.logger.error('Failed to save usage stats:', error);
    }
  }

  /**
   * Select the best provider for a request
   */
  private selectBestProvider(request: LLMRequest): LLMProvider | null {
    let candidates = Array.from(this.providers.values());

    // Filter by preferred provider if specified
    if (request.preferredProvider) {
      candidates = candidates.filter(p => p.name === request.preferredProvider);
    }

    // Filter by required capabilities
    if (request.requiredCapabilities) {
      candidates = candidates.filter(p =>
        request.requiredCapabilities!.every(cap => p.capabilities.includes(cap))
      );
    }

    // Filter by cost optimization
    if (request.costOptimized) {
      candidates.sort((a, b) => (a.costPerMillionTokens || 0) - (b.costPerMillionTokens || 0));
    } else {
      // Sort by priority (lower number = higher priority)
      candidates.sort((a, b) => a.priority - b.priority);
    }

    // Check if provider has API key (for non-local providers)
    for (const provider of candidates) {
      if (provider.type === 'local' || provider.apiKey) {
        return provider;
      }
    }

    return null;
  }

  /**
   * Execute a request with automatic failover
   */
  async executeRequest(request: LLMRequest): Promise<LLMResponse> {
    const startTime = Date.now();
    let provider = this.selectBestProvider(request);

    if (!provider) {
      return {
        content: '',
        provider: 'none',
        model: 'none',
        tokensUsed: 0,
        cost: 0,
        latency: 0,
        success: false,
        error: 'No suitable LLM provider available'
      };
    }

    try {
      this.logger.info(`Executing request with provider: ${provider.name}`);

      let response: LLMResponse;

      // Route to appropriate provider handler
      switch (provider.type) {
        case 'claude':
          response = await this.executeClaudeRequest(provider, request);
          break;
        case 'zlaude':
          response = await this.executeZlaudeRequest(provider, request);
          break;
        case 'openai':
          response = await this.executeOpenAIRequest(provider, request);
          break;
        case 'local':
          response = await this.executeLocalRequest(provider, request);
          break;
        default:
          throw new Error(`Unknown provider type: ${provider.type}`);
      }

      // Update usage statistics
      this.updateUsageStats(provider.name, response.tokensUsed, response.cost);

      response.latency = Date.now() - startTime;
      return response;

    } catch (error) {
      this.logger.error(`Provider ${provider.name} failed:`, error);

      // Try failover to next best provider
      const remainingProviders = Array.from(this.providers.values())
        .filter(p => p.name !== provider.name && (p.type === 'local' || p.apiKey));

      for (const fallbackProvider of remainingProviders) {
        try {
          this.logger.info(`Trying failover provider: ${fallbackProvider.name}`);
          request.preferredProvider = fallbackProvider.name;
          return await this.executeRequest(request);
        } catch (fallbackError) {
          this.logger.error(`Failover provider ${fallbackProvider.name} also failed:`, fallbackError);
        }
      }

      return {
        content: '',
        provider: provider.name,
        model: provider.model,
        tokensUsed: 0,
        cost: 0,
        latency: Date.now() - startTime,
        success: false,
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  /**
   * Execute request with Claude API
   */
  private async executeClaudeRequest(provider: LLMProvider, request: LLMRequest): Promise<LLMResponse> {
    // This would integrate with the actual Claude API
    // For now, return a mock response
    return {
      content: `Claude response to: ${request.prompt.substring(0, 100)}...`,
      provider: provider.name,
      model: provider.model,
      tokensUsed: 500,
      cost: (500 / 1000000) * (provider.costPerMillionTokens || 0),
      latency: 0,
      success: true
    };
  }

  /**
   * Execute request with Zlaude (specialized Claude instance)
   */
  private async executeZlaudeRequest(provider: LLMProvider, request: LLMRequest): Promise<LLMResponse> {
    // This would integrate with your Zlaude instance
    return {
      content: `Zlaude specialized response to: ${request.prompt.substring(0, 100)}...`,
      provider: provider.name,
      model: provider.model,
      tokensUsed: 450,
      cost: (450 / 1000000) * (provider.costPerMillionTokens || 0),
      latency: 0,
      success: true
    };
  }

  /**
   * Execute request with OpenAI API
   */
  private async executeOpenAIRequest(provider: LLMProvider, request: LLMRequest): Promise<LLMResponse> {
    // This would integrate with OpenAI API
    return {
      content: `OpenAI response to: ${request.prompt.substring(0, 100)}...`,
      provider: provider.name,
      model: provider.model,
      tokensUsed: 600,
      cost: (600 / 1000000) * (provider.costPerMillionTokens || 0),
      latency: 0,
      success: true
    };
  }

  /**
   * Execute request with local model (Ollama/LM Studio)
   */
  private async executeLocalRequest(provider: LLMProvider, request: LLMRequest): Promise<LLMResponse> {
    // This would integrate with local model API
    return {
      content: `Local model response to: ${request.prompt.substring(0, 100)}...`,
      provider: provider.name,
      model: provider.model,
      tokensUsed: 800,
      cost: 0,
      latency: 0,
      success: true
    };
  }

  /**
   * Update usage statistics
   */
  private updateUsageStats(provider: string, tokens: number, cost: number): void {
    if (!this.usageStats[provider]) {
      this.usageStats[provider] = { tokens: 0, cost: 0, requests: 0 };
    }

    this.usageStats[provider].tokens += tokens;
    this.usageStats[provider].cost += cost;
    this.usageStats[provider].requests += 1;

    this.saveUsageStats();
  }

  /**
   * Generate project specifications from vague input
   */
  async generateProjectSpec(userInput: string, context?: string): Promise<ProjectSpec> {
    const prompt = `
You are an expert software architect and project planner. Transform the following vague idea into detailed project specifications.

User Idea: "${userInput}"
${context ? `Additional Context: ${context}` : ''}

Please analyze this and provide a structured response with:
1. Project name suggestion
2. Detailed description
3. Project type (web-app, api, cli, library, mobile, desktop, other)
4. Complexity assessment (simple, medium, complex)
5. Recommended technology stack
6. Key features to implement
7. Technical requirements
8. Architecture approach
9. Estimated timeline
10. Suggested development environment/editor
11. Deployment target recommendations

Respond in JSON format with the following structure:
{
  "name": "project-name",
  "description": "Detailed description...",
  "type": "web-app",
  "complexity": "medium",
  "stack": {
    "frontend": ["React", "TypeScript", "Tailwind"],
    "backend": ["Node.js", "Express", "PostgreSQL"],
    "database": ["PostgreSQL"],
    "devops": ["Docker", "GitHub Actions"],
    "testing": ["Jest", "Cypress"]
  },
  "features": ["User authentication", "Real-time updates", "Data visualization"],
  "requirements": ["Responsive design", "API integration", "Database management"],
  "architecture": "Microservices architecture with separate frontend and backend",
  "timeline": "4-6 weeks for MVP",
  "preferredEditor": "VS Code with recommended extensions",
  "deploymentTarget": "Cloud platform (Vercel for frontend, Railway for backend)"
}
`;

    const response = await this.executeRequest({
      prompt,
      requiredCapabilities: ['reasoning', 'analysis'],
      preferredProvider: 'claude-sonnet'
    });

    if (!response.success) {
      throw new Error(`Failed to generate project spec: ${response.error}`);
    }

    try {
      // Extract JSON from response
      const jsonMatch = response.content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }

      const spec: ProjectSpec = JSON.parse(jsonMatch[0]);
      this.logger.info(`Generated project spec: ${spec.name} (${spec.type})`);
      return spec;

    } catch (error) {
      this.logger.error('Failed to parse project spec:', error);
      throw new Error('Invalid project specification received from LLM');
    }
  }

  /**
   * Get usage statistics
   */
  getUsageStats(): { [provider: string]: { tokens: number; cost: number; requests: number } } {
    return { ...this.usageStats };
  }

  /**
   * Get available providers
   */
  getProviders(): LLMProvider[] {
    return Array.from(this.providers.values());
  }

  /**
   * Add or update a provider
   */
  updateProvider(provider: LLMProvider): void {
    this.providers.set(provider.name, provider);
    this.saveProviders();
    this.logger.info(`Updated provider: ${provider.name}`);
  }

  /**
   * Remove a provider
   */
  removeProvider(name: string): void {
    this.providers.delete(name);
    this.saveProviders();
    this.logger.info(`Removed provider: ${name}`);
  }
}