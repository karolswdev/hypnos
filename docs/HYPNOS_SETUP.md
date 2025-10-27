# Hypnos - Workflow Automation Daemon

## Overview

Hypnos is a daemonized version of CodeMachine that provides Telegram-based remote workflow execution, cron scheduling, and automated task management. It allows you to control your workflow automation from anywhere using Telegram messages.

## Features

🌙 **Daemon Service** - Runs continuously in the background
📱 **Telegram Integration** - Control workflows via Telegram bot
⏰ **Cron Scheduling** - Schedule automated workflow execution
📋 **Built-in Templates** - Pre-configured workflows for common tasks
🔄 **Remote Execution** - Execute workflows in any directory remotely
📊 **Real-time Monitoring** - Track workflow progress and results
🔐 **Secure Access** - User authentication and directory security
📈 **Notifications** - Get notified about workflow completion and failures

## Installation

### Prerequisites

- Node.js 18+
- npm or yarn
- Telegram account
- (Optional) System administrator access for service installation

### 1. Install Hypnos

```bash
# Clone the repository
git clone https://github.com/yourusername/CodeMachine-CLI.git
cd CodeMachine-CLI

# Install dependencies
npm install

# Build the project
npm run build

# Install globally
npm install -g .
```

### 2. Initial Setup

```bash
# Run the setup wizard
hypnos setup
```

The setup wizard will guide you through:

1. **Creating a Telegram Bot**
   - Go to https://t.me/BotFather
   - Send: `/newbot`
   - Enter bot name: `Hypnos Bot`
   - Enter username: `hypnos_yourname_bot`
   - Copy the bot token

2. **Getting Your Telegram User ID**
   - Go to https://t.me/userinfobot
   - Send any message
   - Copy your user ID

3. **Configuring Hypnos**
   - Run: `hypnos config edit`
   - Add your bot token and user ID

## Configuration

### Basic Configuration

```bash
# Edit configuration
hypnos config edit

# Or set specific values
hypnos config set telegram.botToken "YOUR_BOT_TOKEN"
hypnos config set telegram.adminUsers ["YOUR_USER_ID"]
hypnos config set telegram.enabled true
```

### Configuration File Location

- **Linux/macOS**: `~/.hypnos/config.json`
- **Windows**: `%USERPROFILE%\.hypnos\config.json`

### Configuration Options

```json
{
  "daemon": {
    "port": 3001,
    "host": "localhost",
    "logLevel": "info",
    "dataDir": "~/.hypnos",
    "maxWorkflows": 10,
    "workflowTimeout": 60
  },
  "telegram": {
    "enabled": true,
    "botToken": "YOUR_BOT_TOKEN",
    "allowedUsers": ["USER_ID_1", "USER_ID_2"],
    "adminUsers": ["YOUR_USER_ID"],
    "enableNotifications": true,
    "notificationLevel": "all"
  },
  "web": {
    "enabled": true,
    "port": 3000,
    "host": "localhost",
    "autoOpen": false
  },
  "scheduling": {
    "enabled": true,
    "timezone": "UTC",
    "maxConcurrentJobs": 3
  },
  "templates": {
    "enabled": true,
    "autoUpdate": false,
    "customTemplatesDir": "~/.hypnos/templates"
  },
  "security": {
    "allowedDirectories": ["~"],
    "requireAuthForRemoteExecution": true,
    "sanitizeCommands": true
  }
}
```

## Usage

### Starting the Daemon

```bash
# Start in foreground
hypnos daemon start --foreground

# Start in background
hypnos daemon start

# Start with custom config
hypnos daemon start --config /path/to/config.json
```

### Installing as System Service

```bash
# Install as system service (Linux)
hypnos daemon install

# Start the service
sudo systemctl start hypnos

# Enable on boot
sudo systemctl enable hypnos

# Check status
sudo systemctl status hypnos
```

### Telegram Commands

Once the daemon is running and Telegram is configured, you can use these commands:

#### Basic Commands
- `/start` - Initialize conversation
- `/help` - Show available commands
- `/status` - Check daemon status
- `/ping` - Test bot response time

#### Workflow Control
- `/run <directory>` - Execute workflow in directory
- `/list` - List available workflows
- `/stop <workflow_id>` - Stop running workflow

#### Template Management
- `/template list` - Show available templates
- `/template use <name> <directory>` - Use template
- `/template create <name>` - Create custom template

#### Scheduling
- `/schedule list` - Show scheduled jobs
- `/schedule add "<cron>" <directory>` - Add scheduled job
- `/schedule remove <job_id>` - Remove scheduled job

#### Admin Commands (Admins only)
- `/restart` - Restart daemon
- `/config get` - View configuration
- `/config set <key> <value>` - Update configuration
- `/logs [lines]` - View recent logs
- `/users` - Manage allowed users
- `/admin` - Admin panel

## Built-in Templates

Hypnos includes pre-configured templates for common automation scenarios:

### Development Templates
- **web-app** - Full-stack web application development
- **api-service** - REST API service creation
- **automated-testing** - Comprehensive testing setup

### Data Templates
- **data-analysis** - Data analysis pipeline
- **documentation-generator** - Automatic documentation generation

### Operations Templates
- **deployment-automation** - CI/CD and deployment setup
- **system-backup** - Automated backup system
- **code-review** - Automated code review

### Using Templates

```bash
# Via Telegram
/template use web-app /home/user/my-project

# Via CLI
hypnos template use web-app /home/user/my-project

# List all templates
hypnos template list
```

## Scheduling

### Adding Scheduled Jobs

```bash
# Via Telegram
/schedule add "0 2 * * *" /home/user/backup

# Daily at 2 AM
/schedule add "0 2 * * *" /home/user/daily-tasks

# Every Monday at 9 AM
/schedule add "0 9 * * 1" /home/user/weekly-report

# Every 5 minutes
/schedule add "*/5 * * * *" /home/user/monitoring
```

### Managing Schedules

```bash
# List all scheduled jobs
hypnos schedule list

# Remove a scheduled job
hypnos schedule remove <job_id>

# Enable/disable a job
hypnos schedule toggle <job_id> true
```

## Security

### Directory Access Control

Hypnos restricts workflow execution to configured directories:

```json
{
  "security": {
    "allowedDirectories": [
      "/home/user",
      "/home/user/projects",
      "/var/www"
    ]
  }
}
```

### User Authentication

- **Admin Users**: Full control over daemon
- **Regular Users**: Can execute workflows in allowed directories

```bash
# Add admin user
hypnos users add <TELEGRAM_USER_ID> admin

# Add regular user
hypnos users add <TELEGRAM_USER_ID> user

# Remove user
hypnos users remove <TELEGRAM_USER_ID>
```

## Monitoring and Logs

### Checking Status

```bash
# Via CLI
hypnos daemon status

# Via Telegram
/status

# Web interface
http://localhost:3000
```

### Viewing Logs

```bash
# View last 50 log lines
hypnos daemon logs

# Follow logs in real-time
hypnos daemon logs --follow

# View specific number of lines
hypnos daemon logs --lines 100

# Filter by log level
hypnos daemon logs --level error
```

## Web Interface

Hypnos includes a web interface for visual workflow monitoring:

- **URL**: http://localhost:3000
- **Features**: Real-time workflow progress, agent outputs, system metrics

## Troubleshooting

### Common Issues

#### Bot Not Responding
1. Check bot token is correct
2. Verify user ID is in `adminUsers` or `allowedUsers`
3. Check daemon is running: `hypnos daemon status`

#### Workflow Execution Fails
1. Check directory is in `allowedDirectories`
2. Verify CodeMachine installation
3. Check logs: `hypnos daemon logs`

#### Service Won't Start
1. Check configuration syntax: `hypnos config validate`
2. Verify file permissions
3. Check system logs: `journalctl -u hypnos`

### Debug Mode

```bash
# Start with debug logging
DEBUG=hypnos:* hypnos daemon start --foreground

# Check configuration
hypnos config validate
```

### Reset Configuration

```bash
# Reset to default configuration
hypnos config reset

# Re-initialize setup
hypnos setup
```

## API Reference

### Configuration Commands

```bash
hypnos config get [key]           # Get configuration value
hypnos config set <key> <value>   # Set configuration value
hypnos config edit                # Edit configuration file
hypnos config validate            # Validate configuration
hypnos config reset               # Reset to defaults
```

### Template Commands

```bash
hypnos template list              # List all templates
hypnos template use <name> <dir>  # Use template
hypnos template info <name>       # Show template details
hypnos template create <name>     # Create custom template
```

### Schedule Commands

```bash
hypnos schedule list              # List scheduled jobs
hypnos schedule add <cron> <dir>  # Add scheduled job
hypnos schedule remove <id>       # Remove job
hypnos schedule toggle <id>       # Enable/disable job
```

## Support

- **Documentation**: [Full documentation](./README.md)
- **Issues**: [GitHub Issues](https://github.com/yourusername/CodeMachine-CLI/issues)
- **Community**: [Discord Server](https://discord.gg/hypnos)

## Contributing

Contributions are welcome! Please see the [Contributing Guide](./CONTRIBUTING.md) for details.

## License

Hypnos is released under the MIT License. See [LICENSE](./LICENSE) for details.