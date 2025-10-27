/**
 * Intelligent Workspace Generator for Hypnos
 *
 * Transforms project specifications into complete, functional workspaces
 * with proper structure, configurations, and development environment setup
 */

import { createLogger, Logger } from '../../utils/logger.js';
import { LLMManager, ProjectSpec, LLMRequest } from './llm-manager.js';
import { WorkspaceManager } from './workspace-manager.js';
import * as fs from 'node:fs';
import * as path from 'node:path';

export interface GenerationOptions {
  preferredLLM?: string;
  includeTests?: boolean;
  includeCI?: boolean;
  includeDocker?: boolean;
  preferredEditor?: string;
  gitInit?: boolean;
  installDependencies?: boolean;
}

export interface GenerationProgress {
  stage: string;
  progress: number; // 0-100
  message: string;
  details?: any;
}

export interface GeneratedWorkspace {
  spec: ProjectSpec;
  workspaceId: string;
  path: string;
  structure: WorkspaceStructure;
  generatedFiles: string[];
  success: boolean;
  error?: string;
  generationTime: number;
}

export interface WorkspaceStructure {
  directories: string[];
  files: { [path: string]: string };
  configurations: { [type: string]: any };
  scripts: { [name: string]: string };
}

export class WorkspaceGenerator {
  private logger: Logger;
  private llmManager: LLMManager;
  private workspaceManager: WorkspaceManager;
  private progressCallbacks: ((progress: GenerationProgress) => void)[] = [];

  constructor(workspaceManager: WorkspaceManager) {
    this.logger = createLogger('workspace-generator');
    this.llmManager = new LLMManager();
    this.workspaceManager = workspaceManager;
  }

  /**
   * Register a progress callback
   */
  onProgress(callback: (progress: GenerationProgress) => void): void {
    this.progressCallbacks.push(callback);
  }

  /**
   * Emit progress update
   */
  private emitProgress(stage: string, progress: number, message: string, details?: any): void {
    const progressData: GenerationProgress = { stage, progress, message, details };
    this.progressCallbacks.forEach(callback => callback(progressData));
  }

  /**
   * Generate complete workspace from vague idea
   */
  async generateFromIdea(
    userId: string,
    idea: string,
    options: GenerationOptions = {}
  ): Promise<GeneratedWorkspace> {
    const startTime = Date.now();

    try {
      this.emitProgress('analysis', 0, 'Analyzing your idea and gathering requirements...');

      // Step 1: Generate detailed project specifications
      this.emitProgress('specification', 10, 'Creating detailed project specifications...');
      const spec = await this.llmManager.generateProjectSpec(idea);

      // Apply user preferences to spec
      if (options.preferredEditor) {
        spec.preferredEditor = options.preferredEditor;
      }

      this.emitProgress('specification', 25, 'Project specifications created', { spec });

      // Step 2: Create workspace
      this.emitProgress('workspace', 30, 'Creating secure workspace...');
      const workspace = await this.workspaceManager.createWorkspace({
        name: spec.name,
        description: spec.description,
        owner: userId,
        tags: [spec.type, spec.complexity, 'generated']
      });

      // Step 3: Generate workspace structure
      this.emitProgress('structure', 40, 'Designing workspace structure...');
      const structure = await this.generateWorkspaceStructure(spec, options);

      this.emitProgress('structure', 60, 'Workspace structure designed', {
        directories: structure.directories.length,
        files: Object.keys(structure.files).length
      });

      // Step 4: Create all files and directories
      this.emitProgress('creation', 70, 'Creating files and directories...');
      await this.createWorkspaceStructure(workspace.path, structure);

      this.emitProgress('creation', 85, 'Files and directories created');

      // Step 5: Initialize git and install dependencies
      this.emitProgress('setup', 90, 'Setting up development environment...');
      await this.setupDevelopmentEnvironment(workspace.path, spec, options);

      this.emitProgress('completion', 100, 'Workspace generation complete!');

      const generatedWorkspace: GeneratedWorkspace = {
        spec,
        workspaceId: workspace.id,
        path: workspace.path,
        structure,
        generatedFiles: Object.keys(structure.files),
        success: true,
        generationTime: Date.now() - startTime
      };

      this.logger.info(`Successfully generated workspace: ${spec.name} in ${generatedWorkspace.generationTime}ms`);
      return generatedWorkspace;

    } catch (error) {
      this.emitProgress('error', 0, 'Generation failed', { error: error instanceof Error ? error.message : String(error) });

      return {
        spec: {} as ProjectSpec,
        workspaceId: '',
        path: '',
        structure: { directories: [], files: {}, configurations: {}, scripts: {} },
        generatedFiles: [],
        success: false,
        error: error instanceof Error ? error.message : String(error),
        generationTime: Date.now() - startTime
      };
    }
  }

  /**
   * Generate workspace structure based on project specifications
   */
  private async generateWorkspaceStructure(spec: ProjectSpec, options: GenerationOptions): Promise<WorkspaceStructure> {
    const prompt = `
You are an expert software architect. Create a complete workspace structure for the following project:

Project Specifications:
${JSON.stringify(spec, null, 2)}

Generation Options:
${JSON.stringify(options, null, 2)}

Please provide a detailed workspace structure including:
1. Directory structure (as JSON array)
2. All configuration files with content
3. Package.json with appropriate dependencies
4. README.md with project setup instructions
5. Environment configuration files
6. Development environment files (eslintrc, prettier, etc.)
7. Testing configuration (if requested)
8. CI/CD configuration (if requested)
9. Docker configuration (if requested)
10. Editor-specific settings (${spec.preferredEditor || 'VS Code'})

Respond in JSON format with the following structure:
{
  "directories": ["src", "src/components", "src/utils", "public", "tests"],
  "files": {
    "package.json": "{ content: '...' }",
    "README.md": "# Project Title\\n\\nDescription...",
    ".env.example": "API_KEY=your_key_here",
    "src/index.js": "// Main entry point",
    "src/App.js": "// Main application component"
  },
  "configurations": {
    "eslint": "{ rules: {...} }",
    "prettier": "{ semi: true }",
    "jest": "{ testEnvironment: 'jsdom' }"
  },
  "scripts": {
    "dev": "npm run dev",
    "build": "npm run build",
    "test": "npm test",
    "start": "npm start"
  }
}

Make sure all file contents are properly escaped and valid JSON strings. Include modern best practices and security considerations.
`;

    const response = await this.llmManager.executeRequest({
      prompt,
      requiredCapabilities: ['coding', 'reasoning'],
      preferredProvider: options.preferredLLM || 'zlaude-coder'
    });

    if (!response.success) {
      throw new Error(`Failed to generate workspace structure: ${response.error}`);
    }

    try {
      const jsonMatch = response.content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in workspace structure response');
      }

      const structure: WorkspaceStructure = JSON.parse(jsonMatch[0]);

      // Validate structure
      if (!structure.directories || !Array.isArray(structure.directories)) {
        throw new Error('Invalid directories in workspace structure');
      }

      if (!structure.files || typeof structure.files !== 'object') {
        throw new Error('Invalid files in workspace structure');
      }

      return structure;

    } catch (error) {
      this.logger.error('Failed to parse workspace structure:', error);
      throw new Error('Invalid workspace structure received from LLM');
    }
  }

  /**
   * Create workspace structure on filesystem
   */
  private async createWorkspaceStructure(workspacePath: string, structure: WorkspaceStructure): Promise<void> {
    // Create all directories
    for (const dir of structure.directories) {
      const dirPath = path.join(workspacePath, dir);
      fs.mkdirSync(dirPath, { recursive: true });
      this.logger.debug(`Created directory: ${dir}`);
    }

    // Create all files
    for (const [filePath, content] of Object.entries(structure.files)) {
      const fullPath = path.join(workspacePath, filePath);

      // Ensure parent directory exists
      const parentDir = path.dirname(fullPath);
      if (!fs.existsSync(parentDir)) {
        fs.mkdirSync(parentDir, { recursive: true });
      }

      fs.writeFileSync(fullPath, content, 'utf-8');
      this.logger.debug(`Created file: ${filePath}`);
    }

    // Create configuration files
    for (const [configType, config] of Object.entries(structure.configurations)) {
      const configPath = path.join(workspacePath, `.${configType}rc.json`);
      fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf-8');
      this.logger.debug(`Created config: .${configType}rc.json`);
    }
  }

  /**
   * Set up development environment
   */
  private async setupDevelopmentEnvironment(workspacePath: string, spec: ProjectSpec, options: GenerationOptions): Promise<void> {
    // Initialize git repository
    if (options.gitInit !== false) {
      try {
        const { spawn } = await import('child_process');
        await new Promise<void>((resolve, reject) => {
          const git = spawn('git', ['init'], { cwd: workspacePath });
          git.on('close', (code) => {
            if (code === 0) {
              resolve();
            } else {
              reject(new Error(`Git init failed with code ${code}`));
            }
          });
        });

        // Create .gitignore if not exists
        const gitignorePath = path.join(workspacePath, '.gitignore');
        if (!fs.existsSync(gitignorePath)) {
          const gitignoreContent = `
# Dependencies
node_modules/
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# Environment variables
.env
.env.local
.env.development.local
.env.test.local
.env.production.local

# Build outputs
dist/
build/
*.tgz

# IDE
.vscode/
.idea/
*.swp
*.swo

# OS
.DS_Store
Thumbs.db

# Logs
logs/
*.log

# Runtime
.pids/
*.pid
*.seed
*.pid.lock

# Coverage
coverage/
.nyc_output/

# Temporary files
tmp/
temp/
`;
          fs.writeFileSync(gitignorePath, gitignoreContent.trim(), 'utf-8');
        }

        this.logger.debug('Git repository initialized');
      } catch (error) {
        this.logger.warn('Git initialization failed:', error);
      }
    }

    // Create editor-specific settings
    if (spec.preferredEditor || options.preferredEditor) {
      await this.createEditorSettings(workspacePath, spec.preferredEditor || options.preferredEditor!, spec);
    }

    // Install dependencies (if requested and package.json exists)
    if (options.installDependencies !== false) {
      const packageJsonPath = path.join(workspacePath, 'package.json');
      if (fs.existsSync(packageJsonPath)) {
        try {
          const { spawn } = await import('child_process');
          await new Promise<void>((resolve, reject) => {
            const npm = spawn('npm', ['install'], {
              cwd: workspacePath,
              stdio: 'pipe'
            });
            npm.on('close', (code) => {
              if (code === 0) {
                this.logger.debug('Dependencies installed successfully');
                resolve();
              } else {
                reject(new Error(`npm install failed with code ${code}`));
              }
            });
          });
        } catch (error) {
          this.logger.warn('Dependency installation failed:', error);
        }
      }
    }
  }

  /**
   * Create editor-specific settings
   */
  private async createEditorSettings(workspacePath: string, editor: string, spec: ProjectSpec): Promise<void> {
    const editorDir = path.join(workspacePath, '.vscode');
    fs.mkdirSync(editorDir, { recursive: true });

    const settings = {
      "editor.formatOnSave": true,
      "editor.codeActionsOnSave": {
        "source.fixAll.eslint": true
      },
      "typescript.preferences.importModuleSpecifier": "relative",
      "emmet.includeLanguages": {
        "javascript": "javascriptreact"
      }
    };

    // Add project-specific settings
    if (spec.stack.frontend?.includes('React') || spec.stack.frontend?.includes('Vue')) {
      settings["files.associations"] = {
        "*.js": "javascriptreact",
        "*.jsx": "javascriptreact"
      };
    }

    fs.writeFileSync(
      path.join(editorDir, 'settings.json'),
      JSON.stringify(settings, null, 2),
      'utf-8'
    );

    // Create extensions.json
    const extensions = {
      "recommendations": [
        "ms-vscode.vscode-typescript-next",
        "esbenp.prettier-vscode",
        "dbaeumer.vscode-eslint",
        "bradlc.vscode-tailwindcss"
      ]
    };

    // Add stack-specific extensions
    if (spec.stack.frontend?.includes('React')) {
      extensions.recommendations.push("ms-vscode.vscode-react-native");
    }
    if (spec.stack.testing?.includes('Jest')) {
      extensions.recommendations.push("Orta.vscode-jest");
    }
    if (spec.stack.devops?.includes('Docker')) {
      extensions.recommendations.push("ms-azuretools.vscode-docker");
    }

    fs.writeFileSync(
      path.join(editorDir, 'extensions.json'),
      JSON.stringify(extensions, null, 2),
      'utf-8'
    );

    this.logger.debug(`Created ${editor} settings`);
  }

  /**
   * Enhance existing workspace with new features
   */
  async enhanceWorkspace(
    workspaceId: string,
    userId: string,
    feature: string,
    options: GenerationOptions = {}
  ): Promise<GeneratedWorkspace> {
    const workspace = await this.workspaceManager.getWorkspace(workspaceId);
    if (!workspace || workspace.owner !== userId) {
      throw new Error('Workspace not found or access denied');
    }

    const startTime = Date.now();

    try {
      this.emitProgress('enhancement', 0, 'Analyzing workspace and enhancement request...');

      // Load current workspace spec
      const currentSpecPath = path.join(workspace.path, '.hypnos', 'spec.json');
      let currentSpec: ProjectSpec;

      if (fs.existsSync(currentSpecPath)) {
        currentSpec = JSON.parse(fs.readFileSync(currentSpecPath, 'utf-8'));
      } else {
        // Try to infer from existing structure
        currentSpec = await this.inferSpecFromWorkspace(workspace.path);
      }

      // Generate enhancement specifications
      this.emitProgress('enhancement', 20, 'Designing enhancement implementation...');
      const enhancementSpec = await this.generateEnhancementSpec(currentSpec, feature);

      // Generate new files and modifications
      this.emitProgress('enhancement', 50, 'Creating enhancement files...');
      const enhancementStructure = await this.generateEnhancementStructure(enhancementSpec, currentSpec, options);

      // Apply enhancements
      this.emitProgress('enhancement', 80, 'Applying enhancements to workspace...');
      await this.createWorkspaceStructure(workspace.path, enhancementStructure);

      this.emitProgress('completion', 100, 'Workspace enhancement complete!');

      return {
        spec: currentSpec,
        workspaceId,
        path: workspace.path,
        structure: enhancementStructure,
        generatedFiles: Object.keys(enhancementStructure.files),
        success: true,
        generationTime: Date.now() - startTime
      };

    } catch (error) {
      this.emitProgress('error', 0, 'Enhancement failed', { error: error instanceof Error ? error.message : String(error) });

      return {
        spec: {} as ProjectSpec,
        workspaceId,
        path: workspace.path,
        structure: { directories: [], files: {}, configurations: {}, scripts: {} },
        generatedFiles: [],
        success: false,
        error: error instanceof Error ? error.message : String(error),
        generationTime: Date.now() - startTime
      };
    }
  }

  /**
   * Infer project specifications from existing workspace
   */
  private async inferSpecFromWorkspace(workspacePath: string): Promise<ProjectSpec> {
    // This would analyze existing files to infer project type and structure
    // For now, return a basic inferred spec
    return {
      name: path.basename(workspacePath),
      description: 'Existing project workspace',
      type: 'other',
      complexity: 'medium',
      stack: {},
      features: [],
      requirements: []
    };
  }

  /**
   * Generate enhancement specifications
   */
  private async generateEnhancementSpec(currentSpec: ProjectSpec, feature: string): Promise<any> {
    const prompt = `
You are an expert software architect. Design an implementation plan for adding the following feature to an existing project:

Current Project Specifications:
${JSON.stringify(currentSpec, null, 2)}

Requested Feature: "${feature}"

Please provide a detailed implementation plan including:
1. Files to create or modify
2. New dependencies to add
3. Configuration changes needed
4. Code structure recommendations
5. Testing strategy

Respond in JSON format with a structure similar to the workspace generator output.
`;

    const response = await this.llmManager.executeRequest({
      prompt,
      requiredCapabilities: ['coding', 'reasoning'],
      preferredProvider: 'zlaude-coder'
    });

    if (!response.success) {
      throw new Error(`Failed to generate enhancement spec: ${response.error}`);
    }

    const jsonMatch = response.content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('No JSON found in enhancement response');
    }

    return JSON.parse(jsonMatch[0]);
  }

  /**
   * Generate enhancement structure
   */
  private async generateEnhancementStructure(enhancementSpec: any, currentSpec: ProjectSpec, options: GenerationOptions): Promise<WorkspaceStructure> {
    // This would convert the enhancement spec into workspace structure
    // For now, return a basic structure
    return {
      directories: [],
      files: enhancementSpec.files || {},
      configurations: enhancementSpec.configurations || {},
      scripts: enhancementSpec.scripts || {}
    };
  }
}