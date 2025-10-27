# Hypnos Architecture Diagram

```mermaid
graph TB
    %% User Interface Layer
    User[👤 User] --> Telegram[📱 Telegram Bot]

    %% Command Processing
    Telegram --> CommandHandler[🎮 Command Handler]

    %% Authentication & Security
    CommandHandler --> Auth[🔐 Authentication Layer]
    Auth --> |User ID Validation| UserContext[👥 User Context]

    %% Core Management Systems
    CommandHandler --> WorkspaceManager[📂 Workspace Manager]
    CommandHandler --> PersonaManager[🎭 Persona Manager]
    CommandHandler --> LLMManager[🤖 LLM Manager]

    %% Workspace System
    WorkspaceManager --> WorkspaceContext[🏗️ Workspace Context]
    WorkspaceManager --> IsolatedStorage[📁 Isolated Storage<br/>~/.hypnos/workspaces/]

    %% Security Features
    IsolatedStorage --> PathTraversal[🛡️ Path Traversal Protection]
    IsolatedStorage --> FileTypeFilter[📋 File Type Filtering]
    IsolatedStorage --> UserIsolation[🔒 User-based Isolation]

    %% Persona System
    PersonaManager --> Personas[🎭 Global Personas<br/>Alex, Sarah, Marcus, Evelyn, Jamie]
    PersonaManager --> Teams[👥 Teams<br/>Full-Stack, Mobile, Enterprise]
    PersonaManager --> PersonaStorage[💾 Persona Config<br/>~/.hypnos/personas.json]

    %% AI/LLM Integration
    LLMManager --> Providers[🔌 LLM Providers<br/>Claude, Zlaude, GPT-4, Local Models]
    LLMManager --> CostOptimization[💰 Cost Optimization]
    LLMManager --> Failover[🔄 Failover System]

    %% Project Generation Workflow
    CommandHandler --> WorkspaceGenerator[🏗️ Workspace Generator]
    WorkspaceGenerator --> ProjectSpec[📋 Project Specification]
    WorkspaceGenerator --> CodeGeneration[💻 Code Generation]
    WorkspaceGenerator --> DependencySetup[📦 Dependency Setup]

    %% AI Integration in Generation
    ProjectSpec --> LLMManager
    CodeGeneration --> PersonaPrompts[🎭 Persona System Prompts]
    PersonaPrompts --> LLMManager

    %% Output & Storage
    CodeGeneration --> GeneratedFiles[📁 Generated Project Files]
    GeneratedFiles --> ProjectStructure[🏗️ Project Structure]
    ProjectStructure --> Documentation[📚 Documentation]

    %% State Management
    UserContext --> WorkspaceContext
    PersonaManager --> ProjectGenerationContext[🎯 Generation Context]

    %% Styling
    classDef userLayer fill:#e1f5fe
    classDef securityLayer fill:#fff3e0
    classDef coreLayer fill:#f3e5f5
    classDef aiLayer fill:#e8f5e8
    classDef storageLayer fill:#fce4ec

    class User,Telegram userLayer
    class Auth,PathTraversal,FileTypeFilter,UserIsolation securityLayer
    class WorkspaceManager,PersonaManager,LLMManager,WorkspaceGenerator coreLayer
    class LLMManager,Providers,CostOptimization,Failover,PersonaPrompts aiLayer
    class IsolatedStorage,PersonaStorage,GeneratedFiles storageLayer
```

## How It Works

1. **🎮 User Interface** - Users interact with Hypnos via Telegram bot commands
2. **🔐 Authentication** - Secure user authentication using Telegram user IDs
3. **📂 Workspace Management** - Isolated workspaces for each user with complete security
4. **🎭 Persona Selection** - Choose AI personas (Alex, Sarah, etc.) or pre-configured teams
5. **🤖 AI Processing** - LLM generation with persona context and multi-provider support
6. **🏗️ Project Generation** - Create complete projects with code, dependencies, and documentation
7. **📁 Secure Storage** - All projects stored in isolated user workspaces

## Key Features

- **🔒 Security First** - Complete workspace isolation and path traversal protection
- **🎭 AI Personas** - Work with different AI personalities for various project types
- **👥 Team Collaboration** - Pre-configured teams (Full-Stack, Mobile, Enterprise)
- **🤖 Multi-LLM Support** - Claude, Zlaude, GPT-4, and local models
- **📱 Telegram Integration** - Control everything from your phone
- **🚀 Intelligent Generation** - Transform vague ideas into complete projects