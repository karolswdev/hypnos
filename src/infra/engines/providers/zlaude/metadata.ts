import type { EngineMetadata } from '../../core/base.js';

export const metadata: EngineMetadata = {
  id: 'zlaude',
  name: 'Zlaude',
  description: 'Authenticate with Zlaude (z.ai Claude wrapper)',
  cliCommand: 'zlaude',
  cliBinary: 'zlaude',
  installCommand: 'npm install -g zlaude',
  defaultModel: 'sonnet',
  order: 3,
  experimental: true,
};