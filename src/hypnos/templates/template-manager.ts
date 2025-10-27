/**
 * Template Manager for Hypnos
 *
 * Manages built-in and custom workflow templates,
 * providing easy access to pre-configured workflows.
 */

import { EventEmitter } from 'node:events';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { createLogger, type Logger } from '../utils/logger.js';
import { BUILTIN_TEMPLATES } from './templates/index.js';

export interface WorkflowTemplate {
  id: string;
  name: string;
  description: string;
  category: 'development' | 'operations' | 'data' | 'testing' | 'deployment' | 'automation';
  tags: string[];
  version: string;
  author: string;
  created: string;
  updated: string;
  requirements: string[];
  estimatedDuration: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  variables: TemplateVariable[];
  workflow: any; // The actual workflow definition
}

export interface TemplateVariable {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'select' | 'multiselect';
  description: string;
  required: boolean;
  default?: any;
  options?: string[]; // For select/multiselect types
  validation?: {
    pattern?: string; // Regex pattern
    min?: number;     // For numbers
    max?: number;     // For numbers
  };
}

export interface TemplateUsageOptions {
  variables?: Record<string, any>;
  directory: string;
  customizations?: {
    agentOverrides?: Record<string, any>;
    skipSteps?: string[];
    additionalSteps?: any[];
  };
}

export class TemplateManager extends EventEmitter {
  private logger: Logger;
  private customTemplates: Map<string, WorkflowTemplate> = new Map();
  private templatesDir: string;

  constructor(templatesDir?: string) {
    super();
    this.logger = createLogger('template-manager');
    this.templatesDir = templatesDir || path.join(process.cwd(), '.hypnos', 'templates');
    this.ensureTemplatesDirectory();
    this.loadCustomTemplates();
  }

  /**
   * Get all available templates (built-in + custom)
   */
  getAllTemplates(): WorkflowTemplate[] {
    return [...BUILTIN_TEMPLATES, ...this.customTemplates.values()];
  }

  /**
   * Get templates by category
   */
  getTemplatesByCategory(category: WorkflowTemplate['category']): WorkflowTemplate[] {
    return this.getAllTemplates().filter(template => template.category === category);
  }

  /**
   * Get templates by tag
   */
  getTemplatesByTag(tag: string): WorkflowTemplate[] {
    return this.getAllTemplates().filter(template =>
      template.tags.some(t => t.toLowerCase() === tag.toLowerCase())
    );
  }

  /**
   * Get template by ID
   */
  getTemplate(templateId: string): WorkflowTemplate | undefined {
    return this.getAllTemplates().find(template => template.id === templateId);
  }

  /**
   * Search templates by name or description
   */
  searchTemplates(query: string): WorkflowTemplate[] {
    const lowercaseQuery = query.toLowerCase();
    return this.getAllTemplates().filter(template =>
      template.name.toLowerCase().includes(lowercaseQuery) ||
      template.description.toLowerCase().includes(lowercaseQuery) ||
      template.tags.some(tag => tag.toLowerCase().includes(lowercaseQuery))
    );
  }

  /**
   * Use a template to create a workflow in a directory
   */
  async useTemplate(templateId: string, options: TemplateUsageOptions): Promise<{
    template: WorkflowTemplate;
    workflowPath: string;
    variables: Record<string, any>;
  }> {
    const template = this.getTemplate(templateId);
    if (!template) {
      throw new Error(`Template not found: ${templateId}`);
    }

    this.logger.info(`Using template: ${template.name} in ${options.directory}`);

    // Validate and process variables
    const processedVariables = await this.processTemplateVariables(template, options.variables || {});

    // Customize workflow based on options
    const customizedWorkflow = this.customizeWorkflow(template, processedVariables, options.customizations);

    // Create workflow files
    const workflowPath = await this.createWorkflowFiles(template, customizedWorkflow, options);

    this.logger.info(`Template workflow created: ${workflowPath}`);
    this.emit('templateUsed', { template, options, workflowPath });

    return {
      template,
      workflowPath,
      variables: processedVariables
    };
  }

  /**
   * Add a custom template
   */
  async addCustomTemplate(template: WorkflowTemplate): Promise<void> {
    // Validate template
    this.validateTemplate(template);

    // Save to file
    const templatePath = path.join(this.templatesDir, `${template.id}.json`);
    fs.writeFileSync(templatePath, JSON.stringify(template, null, 2));

    // Add to memory
    this.customTemplates.set(template.id, template);

    this.logger.info(`Added custom template: ${template.name}`);
    this.emit('templateAdded', template);
  }

  /**
   * Update a custom template
   */
  async updateCustomTemplate(templateId: string, updates: Partial<WorkflowTemplate>): Promise<boolean> {
    const existingTemplate = this.customTemplates.get(templateId);
    if (!existingTemplate) {
      return false;
    }

    const updatedTemplate = {
      ...existingTemplate,
      ...updates,
      updated: new Date().toISOString()
    };

    this.validateTemplate(updatedTemplate);

    // Save to file
    const templatePath = path.join(this.templatesDir, `${templateId}.json`);
    fs.writeFileSync(templatePath, JSON.stringify(updatedTemplate, null, 2));

    // Update in memory
    this.customTemplates.set(templateId, updatedTemplate);

    this.logger.info(`Updated custom template: ${updatedTemplate.name}`);
    this.emit('templateUpdated', updatedTemplate);

    return true;
  }

  /**
   * Remove a custom template
   */
  async removeCustomTemplate(templateId: string): Promise<boolean> {
    const template = this.customTemplates.get(templateId);
    if (!template) {
      return false;
    }

    // Remove file
    const templatePath = path.join(this.templatesDir, `${templateId}.json`);
    if (fs.existsSync(templatePath)) {
      fs.unlinkSync(templatePath);
    }

    // Remove from memory
    this.customTemplates.delete(templateId);

    this.logger.info(`Removed custom template: ${template.name}`);
    this.emit('templateRemoved', template);

    return true;
  }

  /**
   * Get template categories
   */
  getCategories(): Array<{ name: string; count: number }> {
    const categories = new Map<string, number>();

    for (const template of this.getAllTemplates()) {
      categories.set(template.category, (categories.get(template.category) || 0) + 1);
    }

    return Array.from(categories.entries()).map(([name, count]) => ({ name, count }));
  }

  /**
   * Get all tags
   */
  getTags(): Array<{ name: string; count: number }> {
    const tags = new Map<string, number>();

    for (const template of this.getAllTemplates()) {
      for (const tag of template.tags) {
        tags.set(tag, (tags.get(tag) || 0) + 1);
      }
    }

    return Array.from(tags.entries()).map(([name, count]) => ({ name, count }));
  }

  /**
   * Process template variables with validation and defaults
   */
  private async processTemplateVariables(
    template: WorkflowTemplate,
    providedVariables: Record<string, any>
  ): Promise<Record<string, any>> {
    const processed: Record<string, any> = {};

    for (const variable of template.variables) {
      const value = providedVariables[variable.name];

      // Check if required variable is missing
      if (variable.required && (value === undefined || value === null)) {
        throw new Error(`Required variable missing: ${variable.name}`);
      }

      // Use default if value not provided
      const finalValue = value !== undefined ? value : variable.default;

      // Validate value
      if (finalValue !== undefined && finalValue !== null) {
        this.validateVariableValue(variable, finalValue);
      }

      processed[variable.name] = finalValue;
    }

    return processed;
  }

  /**
   * Validate variable value
   */
  private validateVariableValue(variable: TemplateVariable, value: any): void {
    const { validation } = variable;

    if (!validation) return;

    // Type validation
    if (variable.type === 'number' && isNaN(Number(value))) {
      throw new Error(`Variable ${variable.name} must be a number`);
    }

    if (variable.type === 'boolean' && typeof value !== 'boolean') {
      throw new Error(`Variable ${variable.name} must be a boolean`);
    }

    // Pattern validation
    if (validation.pattern && typeof value === 'string') {
      const regex = new RegExp(validation.pattern);
      if (!regex.test(value)) {
        throw new Error(`Variable ${variable.name} does not match required pattern`);
      }
    }

    // Range validation for numbers
    if (variable.type === 'number') {
      const numValue = Number(value);
      if (validation.min !== undefined && numValue < validation.min) {
        throw new Error(`Variable ${variable.name} must be at least ${validation.min}`);
      }
      if (validation.max !== undefined && numValue > validation.max) {
        throw new Error(`Variable ${variable.name} must be at most ${validation.max}`);
      }
    }
  }

  /**
   * Customize workflow based on template variables and options
   */
  private customizeWorkflow(
    template: WorkflowTemplate,
    variables: Record<string, any>,
    customizations?: TemplateUsageOptions['customizations']
  ): any {
    // This would apply variable substitutions and customizations to the workflow
    // For now, return the base workflow
    let workflow = JSON.parse(JSON.stringify(template.workflow));

    // Apply variable substitutions (simplified)
    const workflowString = JSON.stringify(workflow);
    const substitutedString = workflowString.replace(
      /\{\{(\w+)\}\}/g,
      (match, varName) => variables[varName] || match
    );
    workflow = JSON.parse(substitutedString);

    // Apply customizations
    if (customizations?.agentOverrides) {
      // Apply agent overrides
    }

    if (customizations?.skipSteps) {
      // Remove specified steps
    }

    if (customizations?.additionalSteps) {
      // Add additional steps
    }

    return workflow;
  }

  /**
   * Create workflow files in target directory
   */
  private async createWorkflowFiles(
    template: WorkflowTemplate,
    workflow: any,
    options: TemplateUsageOptions
  ): Promise<string> {
    const codemachineDir = path.join(options.directory, '.codemachine');

    // Ensure directory exists
    if (!fs.existsSync(codemachineDir)) {
      fs.mkdirSync(codemachineDir, { recursive: true });
    }

    // Create inputs directory
    const inputsDir = path.join(codemachineDir, 'inputs');
    if (!fs.existsSync(inputsDir)) {
      fs.mkdirSync(inputsDir, { recursive: true });
    }

    // Save workflow definition
    const workflowPath = path.join(codemachineDir, 'workflow.json');
    fs.writeFileSync(workflowPath, JSON.stringify(workflow, null, 2));

    // Create template metadata file
    const metadataPath = path.join(inputsDir, 'template-info.json');
    fs.writeFileSync(metadataPath, JSON.stringify({
      templateId: template.id,
      templateName: template.name,
      templateVersion: template.version,
      usedAt: new Date().toISOString(),
      variables: options.variables,
      directory: options.directory
    }, null, 2));

    return workflowPath;
  }

  /**
   * Validate template structure
   */
  private validateTemplate(template: WorkflowTemplate): void {
    const required = ['id', 'name', 'description', 'category', 'tags', 'version', 'workflow'];

    for (const field of required) {
      if (!(field in template)) {
        throw new Error(`Template missing required field: ${field}`);
      }
    }

    if (!['development', 'operations', 'data', 'testing', 'deployment', 'automation'].includes(template.category)) {
      throw new Error(`Invalid template category: ${template.category}`);
    }

    if (!Array.isArray(template.tags)) {
      throw new Error('Template tags must be an array');
    }

    if (!template.workflow) {
      throw new Error('Template must have a workflow definition');
    }
  }

  /**
   * Ensure templates directory exists
   */
  private ensureTemplatesDirectory(): void {
    if (!fs.existsSync(this.templatesDir)) {
      fs.mkdirSync(this.templatesDir, { recursive: true });
    }
  }

  /**
   * Load custom templates from directory
   */
  private loadCustomTemplates(): void {
    try {
      if (!fs.existsSync(this.templatesDir)) {
        return;
      }

      const files = fs.readdirSync(this.templatesDir);
      let loadedCount = 0;

      for (const file of files) {
        if (file.endsWith('.json')) {
          try {
            const templatePath = path.join(this.templatesDir, file);
            const templateData = JSON.parse(fs.readFileSync(templatePath, 'utf-8'));

            if (this.isValidTemplate(templateData)) {
              this.customTemplates.set(templateData.id, templateData);
              loadedCount++;
            } else {
              this.logger.warn(`Invalid template file: ${file}`);
            }
          } catch (error) {
            this.logger.error(`Failed to load template ${file}:`, error);
          }
        }
      }

      this.logger.info(`Loaded ${loadedCount} custom templates`);

    } catch (error) {
      this.logger.error('Failed to load custom templates:', error);
    }
  }

  /**
   * Check if template data is valid
   */
  private isValidTemplate(data: any): data is WorkflowTemplate {
    return data &&
           typeof data.id === 'string' &&
           typeof data.name === 'string' &&
           typeof data.description === 'string' &&
           typeof data.workflow === 'object';
  }
}