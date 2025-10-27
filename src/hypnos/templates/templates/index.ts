/**
 * Built-in Workflow Templates for Hypnos
 *
 * Pre-configured workflow templates for common automation scenarios.
 */

import type { WorkflowTemplate } from '../template-manager.js';

export const BUILTIN_TEMPLATES: WorkflowTemplate[] = [
  {
    id: 'web-app',
    name: 'Web Application Development',
    description: 'Full-stack web application development workflow with frontend, backend, and deployment',
    category: 'development',
    tags: ['web', 'frontend', 'backend', 'deployment', 'javascript', 'react', 'node'],
    version: '1.0.0',
    author: 'Hypnos Team',
    created: '2024-01-15T00:00:00Z',
    updated: '2024-01-15T00:00:00Z',
    requirements: ['Node.js', 'npm/yarn', 'Git'],
    estimatedDuration: '30-60 minutes',
    difficulty: 'intermediate',
    variables: [
      {
        name: 'projectName',
        type: 'string',
        description: 'Name of the web application',
        required: true,
        validation: { pattern: '^[a-z][a-z0-9-]*$' }
      },
      {
        name: 'framework',
        type: 'select',
        description: 'Frontend framework to use',
        required: true,
        default: 'react',
        options: ['react', 'vue', 'angular', 'svelte']
      },
      {
        name: 'backend',
        type: 'select',
        description: 'Backend technology',
        required: true,
        default: 'node-express',
        options: ['node-express', 'python-fastapi', 'go-gin', 'rust-axum']
      },
      {
        name: 'database',
        type: 'select',
        description: 'Database to use',
        required: true,
        default: 'postgresql',
        options: ['postgresql', 'mysql', 'mongodb', 'sqlite']
      },
      {
        name: 'deployment',
        type: 'select',
        description: 'Deployment target',
        required: true,
        default: 'docker',
        options: ['docker', 'vercel', 'netlify', 'aws']
      }
    ],
    workflow: {
      agents: [
        {
          agentId: 'architect',
          agentName: 'Application Architect',
          instructions: 'Design the overall application architecture including frontend, backend, and database schemas based on the selected technologies.',
          model: 'sonnet'
        },
        {
          agentId: 'frontend-dev',
          agentName: 'Frontend Developer',
          instructions: 'Create the frontend application using {{framework}} with proper component structure, routing, and state management.',
          dependencies: ['architect'],
          model: 'sonnet'
        },
        {
          agentId: 'backend-dev',
          agentName: 'Backend Developer',
          instructions: 'Implement the backend API using {{backend}} with proper authentication, database integration with {{database}}, and REST endpoints.',
          dependencies: ['architect'],
          model: 'sonnet'
        },
        {
          agentId: 'fullstack-integrator',
          agentName: 'Full Stack Integrator',
          instructions: 'Integrate frontend and backend, ensure proper API communication, and test the complete application flow.',
          dependencies: ['frontend-dev', 'backend-dev'],
          model: 'sonnet'
        },
        {
          agentId: 'deployment-specialist',
          agentName: 'Deployment Specialist',
          instructions: 'Set up {{deployment}} deployment configuration, CI/CD pipeline, and deployment documentation.',
          dependencies: ['fullstack-integrator'],
          model: 'sonnet'
        }
      ]
    }
  },

  {
    id: 'api-service',
    name: 'REST API Service',
    description: 'Create a production-ready REST API service with authentication, documentation, and testing',
    category: 'development',
    tags: ['api', 'rest', 'backend', 'microservices', 'documentation'],
    version: '1.0.0',
    author: 'Hypnos Team',
    created: '2024-01-15T00:00:00Z',
    updated: '2024-01-15T00:00:00Z',
    requirements: ['Node.js/Python/Go', 'OpenAPI Specification'],
    estimatedDuration: '20-40 minutes',
    difficulty: 'intermediate',
    variables: [
      {
        name: 'serviceName',
        type: 'string',
        description: 'Name of the API service',
        required: true,
        validation: { pattern: '^[a-z][a-z0-9-]*$' }
      },
      {
        name: 'language',
        type: 'select',
        description: 'Programming language for the API',
        required: true,
        default: 'node',
        options: ['node', 'python', 'go', 'rust']
      },
      {
        name: 'authentication',
        type: 'select',
        description: 'Authentication method',
        required: true,
        default: 'jwt',
        options: ['jwt', 'oauth2', 'api-key', 'basic']
      },
      {
        name: 'database',
        type: 'select',
        description: 'Database for the API',
        required: true,
        default: 'postgresql',
        options: ['postgresql', 'mysql', 'mongodb', 'sqlite']
      }
    ],
    workflow: {
      agents: [
        {
          agentId: 'api-designer',
          agentName: 'API Designer',
          instructions: 'Design comprehensive REST API endpoints, data models, and create OpenAPI specification for {{serviceName}}.',
          model: 'sonnet'
        },
        {
          agentId: 'backend-developer',
          agentName: 'Backend Developer',
          instructions: 'Implement the REST API using {{language}} with {{database}} integration and {{authentication}} authentication.',
          dependencies: ['api-designer'],
          model: 'sonnet'
        },
        {
          agentId: 'test-engineer',
          agentName: 'Test Engineer',
          instructions: 'Create comprehensive unit tests, integration tests, and API documentation for the service.',
          dependencies: ['backend-developer'],
          model: 'sonnet'
        },
        {
          agentId: 'devops-engineer',
          agentName: 'DevOps Engineer',
          instructions: 'Set up Docker configuration, environment management, and deployment scripts for the API service.',
          dependencies: ['test-engineer'],
          model: 'sonnet'
        }
      ]
    }
  },

  {
    id: 'data-analysis',
    name: 'Data Analysis Pipeline',
    description: 'Automated data analysis pipeline with data extraction, cleaning, analysis, and visualization',
    category: 'data',
    tags: ['data', 'analysis', 'python', 'visualization', 'automation'],
    version: '1.0.0',
    author: 'Hypnos Team',
    created: '2024-01-15T00:00:00Z',
    updated: '2024-01-15T00:00:00Z',
    requirements: ['Python', 'pandas', 'matplotlib/plotly', 'jupyter'],
    estimatedDuration: '15-30 minutes',
    difficulty: 'intermediate',
    variables: [
      {
        name: 'dataSource',
        type: 'string',
        description: 'Path or URL to the data source',
        required: true
      },
      {
        name: 'analysisType',
        type: 'select',
        description: 'Type of analysis to perform',
        required: true,
        default: 'exploratory',
        options: ['exploratory', 'statistical', 'machine-learning', 'time-series']
      },
      {
        name: 'outputFormat',
        type: 'multiselect',
        description: 'Output formats for results',
        required: true,
        default: ['report', 'charts'],
        options: ['report', 'charts', 'dashboard', 'api']
      }
    ],
    workflow: {
      agents: [
        {
          agentId: 'data-engineer',
          agentName: 'Data Engineer',
          instructions: 'Extract data from {{dataSource}}, clean and preprocess the data for analysis.',
          model: 'sonnet'
        },
        {
          agentId: 'data-analyst',
          agentName: 'Data Analyst',
          instructions: 'Perform {{analysisType}} analysis on the cleaned data, generate insights and statistical summaries.',
          dependencies: ['data-engineer'],
          model: 'sonnet'
        },
        {
          agentId: 'visualization-specialist',
          agentName: 'Visualization Specialist',
          instructions: 'Create compelling visualizations and charts based on the analysis results.',
          dependencies: ['data-analyst'],
          model: 'sonnet'
        },
        {
          agentId: 'report-writer',
          agentName: 'Report Writer',
          instructions: 'Generate comprehensive analysis report with findings, visualizations, and recommendations.',
          dependencies: ['visualization-specialist'],
          model: 'sonnet'
        }
      ]
    }
  },

  {
    id: 'automated-testing',
    name: 'Automated Testing Suite',
    description: 'Set up comprehensive automated testing including unit, integration, and E2E tests',
    category: 'testing',
    tags: ['testing', 'automation', 'ci-cd', 'quality-assurance'],
    version: '1.0.0',
    author: 'Hypnos Team',
    created: '2024-01-15T00:00:00Z',
    updated: '2024-01-15T00:00:00Z',
    requirements: ['Node.js/Python', 'Testing frameworks', 'CI/CD platform'],
    estimatedDuration: '20-35 minutes',
    difficulty: 'intermediate',
    variables: [
      {
        name: 'projectType',
        type: 'select',
        description: 'Type of project to test',
        required: true,
        default: 'web-app',
        options: ['web-app', 'api', 'mobile-app', 'library']
      },
      {
        name: 'testFrameworks',
        type: 'multiselect',
        description: 'Testing frameworks to use',
        required: true,
        default: ['jest', 'cypress'],
        options: ['jest', 'mocha', 'cypress', 'playwright', 'pytest', 'selenium']
      },
      {
        name: 'coverage',
        type: 'number',
        description: 'Target code coverage percentage',
        required: true,
        default: 80,
        validation: { min: 0, max: 100 }
      }
    ],
    workflow: {
      agents: [
        {
          agentId: 'test-strategist',
          agentName: 'Test Strategist',
          instructions: 'Design comprehensive testing strategy for {{projectType}} with {{coverage}}% coverage target.',
          model: 'sonnet'
        },
        {
          agentId: 'unit-test-developer',
          agentName: 'Unit Test Developer',
          instructions: 'Create unit tests using {{testFrameworks}} for all business logic and utility functions.',
          dependencies: ['test-strategist'],
          model: 'sonnet'
        },
        {
          agentId: 'integration-test-developer',
          agentName: 'Integration Test Developer',
          instructions: 'Develop integration tests for API endpoints, database operations, and external service integrations.',
          dependencies: ['unit-test-developer'],
          model: 'sonnet'
        },
        {
          agentId: 'e2e-test-developer',
          agentName: 'E2E Test Developer',
          instructions: 'Create end-to-end tests for complete user workflows and critical application paths.',
          dependencies: ['integration-test-developer'],
          model: 'sonnet'
        },
        {
          agentId: 'ci-engineer',
          agentName: 'CI Engineer',
          instructions: 'Set up CI/CD pipeline with automated test execution, coverage reporting, and quality gates.',
          dependencies: ['e2e-test-developer'],
          model: 'sonnet'
        }
      ]
    }
  },

  {
    id: 'documentation-generator',
    name: 'Documentation Generator',
    description: 'Generate comprehensive documentation including API docs, user guides, and developer documentation',
    category: 'automation',
    tags: ['documentation', 'api-docs', 'user-guides', 'markdown'],
    version: '1.0.0',
    author: 'Hypnos Team',
    created: '2024-01-15T00:00:00Z',
    updated: '2024-01-15T00:00:00Z',
    requirements: ['Source code', 'Documentation tools'],
    estimatedDuration: '10-25 minutes',
    difficulty: 'beginner',
    variables: [
      {
        name: 'docType',
        type: 'multiselect',
        description: 'Types of documentation to generate',
        required: true,
        default: ['api', 'readme'],
        options: ['api', 'readme', 'user-guide', 'developer-guide', 'architecture']
      },
      {
        name: 'format',
        type: 'select',
        description: 'Documentation format',
        required: true,
        default: 'markdown',
        options: ['markdown', 'html', 'pdf', 'wiki']
      },
      {
        name: 'includeExamples',
        type: 'boolean',
        description: 'Include code examples in documentation',
        required: true,
        default: true
      }
    ],
    workflow: {
      agents: [
        {
          agentId: 'code-analyzer',
          agentName: 'Code Analyzer',
          instructions: 'Analyze the codebase to extract API endpoints, functions, classes, and their documentation.',
          model: 'sonnet'
        },
        {
          agentId: 'technical-writer',
          agentName: 'Technical Writer',
          instructions: 'Generate {{docType}} documentation in {{format}} format with clear explanations and {{includeExamples}} examples.',
          dependencies: ['code-analyzer'],
          model: 'sonnet'
        },
        {
          agentId: 'documentation-reviewer',
          agentName: 'Documentation Reviewer',
          instructions: 'Review and enhance the generated documentation for clarity, accuracy, and completeness.',
          dependencies: ['technical-writer'],
          model: 'sonnet'
        }
      ]
    }
  },

  {
    id: 'deployment-automation',
    name: 'Deployment Automation',
    description: 'Set up automated deployment pipeline with CI/CD, infrastructure as code, and monitoring',
    category: 'deployment',
    tags: ['deployment', 'ci-cd', 'docker', 'infrastructure', 'monitoring'],
    version: '1.0.0',
    author: 'Hypnos Team',
    created: '2024-01-15T00:00:00Z',
    updated: '2024-01-15T00:00:00Z',
    requirements: ['Docker', 'Cloud provider account', 'CI/CD platform'],
    estimatedDuration: '25-45 minutes',
    difficulty: 'advanced',
    variables: [
      {
        name: 'target',
        type: 'select',
        description: 'Deployment target platform',
        required: true,
        default: 'aws',
        options: ['aws', 'azure', 'gcp', 'digitalocean', 'self-hosted']
      },
      {
        name: 'strategy',
        type: 'select',
        description: 'Deployment strategy',
        required: true,
        default: 'rolling',
        options: ['rolling', 'blue-green', 'canary', 'feature-flags']
      },
      {
        name: 'monitoring',
        type: 'boolean',
        description: 'Include monitoring and alerting setup',
        required: true,
        default: true
      }
    ],
    workflow: {
      agents: [
        {
          agentId: 'infrastructure-architect',
          agentName: 'Infrastructure Architect',
          instructions: 'Design infrastructure architecture for {{target}} deployment with {{strategy}} strategy.',
          model: 'sonnet'
        },
        {
          agentId: 'devops-engineer',
          agentName: 'DevOps Engineer',
          instructions: 'Create Docker containers, Kubernetes manifests, and infrastructure as code for the application.',
          dependencies: ['infrastructure-architect'],
          model: 'sonnet'
        },
        {
          agentId: 'ci-cd-specialist',
          agentName: 'CI/CD Specialist',
          instructions: 'Set up CI/CD pipeline with automated testing, building, and deployment workflows.',
          dependencies: ['devops-engineer'],
          model: 'sonnet'
        },
        {
          agentId: 'monitoring-specialist',
          agentName: 'Monitoring Specialist',
          instructions: 'Implement monitoring, logging, and alerting systems for the deployed application.',
          dependencies: ['ci-cd-specialist'],
          model: 'sonnet'
        }
      ]
    }
  },

  {
    id: 'system-backup',
    name: 'Automated System Backup',
    description: 'Set up automated backup system for databases, files, and application data',
    category: 'operations',
    tags: ['backup', 'automation', 'data-protection', 'maintenance'],
    version: '1.0.0',
    author: 'Hypnos Team',
    created: '2024-01-15T00:00:00Z',
    updated: '2024-01-15T00:00:00Z',
    requirements: ['Backup storage', 'Database access', 'File system access'],
    estimatedDuration: '15-20 minutes',
    difficulty: 'beginner',
    variables: [
      {
        name: 'backupType',
        type: 'multiselect',
        description: 'Types of data to backup',
        required: true,
        default: ['database', 'files'],
        options: ['database', 'files', 'configuration', 'logs']
      },
      {
        name: 'schedule',
        type: 'string',
        description: 'Backup schedule (cron format)',
        required: true,
        default: '0 2 * * *',
        validation: { pattern: '^[0-9*,/-]+\s+[0-9*,/-]+\s+[0-9*,/-]+\s+[0-9*,/-]+\s+[0-9*,/-]+$' }
      },
      {
        name: 'retention',
        type: 'number',
        description: 'Number of days to retain backups',
        required: true,
        default: 30,
        validation: { min: 1, max: 365 }
      }
    ],
    workflow: {
      agents: [
        {
          agentId: 'backup-specialist',
          agentName: 'Backup Specialist',
          instructions: 'Design backup strategy for {{backupType}} with {{retention}} day retention and {{schedule}} schedule.',
          model: 'sonnet'
        },
        {
          agentId: 'automation-engineer',
          agentName: 'Automation Engineer',
          instructions: 'Create automated backup scripts with error handling, compression, and verification.',
          dependencies: ['backup-specialist'],
          model: 'sonnet'
        },
        {
          agentId: 'monitoring-setup',
          agentName: 'Monitoring Setup',
          instructions: 'Set up backup monitoring, alerting for failed backups, and storage capacity monitoring.',
          dependencies: ['automation-engineer'],
          model: 'sonnet'
        }
      ]
    }
  },

  {
    id: 'code-review',
    name: 'Automated Code Review',
    description: 'Automated code review workflow with quality checks, security analysis, and best practices validation',
    category: 'development',
    tags: ['code-review', 'quality', 'security', 'best-practices'],
    version: '1.0.0',
    author: 'Hypnos Team',
    created: '2024-01-15T00:00:00Z',
    updated: '2024-01-15T00:00:00Z',
    requirements: ['Source code', 'Git repository', 'Code analysis tools'],
    estimatedDuration: '10-20 minutes',
    difficulty: 'intermediate',
    variables: [
      {
        name: 'reviewType',
        type: 'multiselect',
        description: 'Types of code review to perform',
        required: true,
        default: ['quality', 'security'],
        options: ['quality', 'security', 'performance', 'style', 'documentation']
      },
      {
        name: 'language',
        type: 'select',
        description: 'Programming language to review',
        required: true,
        default: 'javascript',
        options: ['javascript', 'python', 'java', 'go', 'rust', 'typescript']
      },
      {
        name: 'strictness',
        type: 'select',
        description: 'Review strictness level',
        required: true,
        default: 'standard',
        options: ['lenient', 'standard', 'strict']
      }
    ],
    workflow: {
      agents: [
        {
          agentId: 'code-analyzer',
          agentName: 'Code Analyzer',
          instructions: 'Analyze {{language}} code structure, patterns, and identify potential issues.',
          model: 'sonnet'
        },
        {
          name: 'security-reviewer',
          agentName: 'Security Reviewer',
          instructions: 'Perform security analysis for common vulnerabilities and security best practices.',
          dependencies: ['code-analyzer'],
          model: 'sonnet'
        },
        {
          agentId: 'quality-reviewer',
          agentName: 'Quality Reviewer',
          instructions: 'Review code quality, maintainability, test coverage, and adherence to best practices.',
          dependencies: ['code-analyzer'],
          model: 'sonnet'
        },
        {
          agentId: 'report-generator',
          agentName: 'Report Generator',
          instructions: 'Generate comprehensive code review report with findings, recommendations, and action items.',
          dependencies: ['security-reviewer', 'quality-reviewer'],
          model: 'sonnet'
        }
      ]
    }
  }
];