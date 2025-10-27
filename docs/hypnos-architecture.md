# Hypnos Architecture Overview

## How Hypnos Works

```mermaid
graph TB
    %% User Interface Layer
    User[👤 User] --> Telegram[📱 Telegram Bot]
    User --> WebUI[🌐 Web Interface]

    %% Command Processing
    Telegram --> CommandHandler[🎮 Command Handler]
    WebUI --> CommandHandler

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

    %% Monitoring & Status
    CommandHandler --> StatusMonitor[📊 Status Monitor]
    StatusMonitor --> HealthCheck[🏥 Health Checks]
    StatusMonitor --> Metrics[📈 Usage Metrics]

    %% Styling
    classDef userLayer fill:#e1f5fe
    classDef securityLayer fill:#fff3e0
    classDef coreLayer fill:#f3e5f5
    classDef aiLayer fill:#e8f5e8
    classDef storageLayer fill:#fce4ec

    class User,Telegram,WebUI userLayer
    class Auth,PathTraversal,FileTypeFilter,UserIsolation securityLayer
    class WorkspaceManager,PersonaManager,LLMManager,WorkspaceGenerator coreLayer
    class LLMManager,Providers,CostOptimization,Failover,PersonaPrompts aiLayer
    class IsolatedStorage,PersonaStorage,GeneratedFiles storageLayer
```

## Key Components Explained

### 🎮 **Command Handler**
- Central routing system for all user commands
- Integrates with Telegram Bot API and Web Interface
- Validates permissions and routes to appropriate handlers

### 🔐 **Security Layer**
- User authentication via Telegram user IDs
- Path traversal protection preventing access outside workspaces
- File type filtering to prevent malicious file creation
- Complete isolation of user workspaces

### 📂 **Workspace Management**
- Per-user workspace isolation in `~/.hypnos/workspaces/`
- Workspace context tracking and switching
- Persistent workspace metadata and history
- Active workspace management per user

### 🎭 **Persona & Team System**
- Global persona selection (Alex, Sarah, Marcus, Evelyn, Jamie)
- Pre-configured teams for different project types
- Persistent persona/team selection across sessions
- AI personality integration for project generation

### 🤖 **LLM Management**
- Multi-provider support (Claude, Zlaude, GPT-4, Local Models)
- Cost optimization and failover mechanisms
- Context-aware prompt engineering
- Integration with persona system prompts

### 🏗️ **Project Generation**
- Natural language to project specification
- AI-powered code generation with persona context
- Automatic dependency installation and setup
- Structured project generation with best practices

## Data Flow

1. **User Input** → Telegram Bot or Web Interface
2. **Authentication** → User ID validation and permissions
3. **Command Processing** → Route to appropriate handler
4. **Context Resolution** → Get active workspace, persona, and user context
5. **AI Processing** → LLM generation with persona prompts
6. **Project Creation** → Generate files in isolated workspace
7. **Response** → Return results to user with status updates

## Security Architecture

```
User Request
    ↓
Authentication (Telegram User ID)
    ↓
Authorization (Admin/User Permissions)
    ↓
Workspace Isolation (~/.hypnos/workspaces/user-id/)
    ↓
Path Traversal Protection
    ↓
File Type Filtering
    ↓
Safe File Operations
```

This architecture ensures complete isolation, security, and scalability while providing an intuitive interface for AI-powered project generation.