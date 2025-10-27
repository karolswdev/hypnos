export interface ZlaudeCommandOptions {
  workingDir: string;
  prompt: string;
  model?: string;
}

export interface ZlaudeCommand {
  command: string;
  args: string[];
}

/**
 * Model mapping from config models to Zlaude model names
 * If model is not in this map, it will be passed as-is to zlaude
 */
const MODEL_MAP: Record<string, string> = {
  'gpt-5-codex': 'sonnet', // Map to Claude Sonnet
  'gpt-4': 'sonnet',
  'gpt-3.5-turbo': 'haiku',
  'claude-sonnet-4.5': 'sonnet',
  'claude-sonnet-4.0': 'sonnet',
  'claude-3.5-sonnet': 'sonnet',
  'claude-3-opus': 'opus',
  'claude-3-haiku': 'haiku',
};

/**
 * Maps a model name from config to Zlaude's model naming convention
 * Returns undefined if the model should use zlaude's default
 */
function mapModel(model?: string): string | undefined {
  if (!model) {
    return undefined;
  }

  // If it's in our mapping, use the mapped value
  if (model in MODEL_MAP) {
    return MODEL_MAP[model];
  }

  // If it's already a Claude model name or zlaude-compatible, pass it through
  if (model.startsWith('claude-') || model === 'sonnet' || model === 'opus' || model === 'haiku') {
    return model;
  }

  // Otherwise, don't use a model flag and let zlaude use its default
  return undefined;
}

export function buildZlaudeExecCommand(options: ZlaudeCommandOptions): ZlaudeCommand {
  const { model } = options;

  // Base args: pass through to claude with --print for non-interactive mode
  const args: string[] = [
    '--print',
    '--output-format',
    'stream-json',
    '--verbose',
    '--dangerously-skip-permissions',
    '--permission-mode',
    'bypassPermissions',
  ];

  // Add model if specified and valid
  const mappedModel = mapModel(model);
  if (mappedModel) {
    args.push('--model', mappedModel);
  }

  // Call zlaude - it will forward args to claude
  return {
    command: 'zlaude',
    args,
  };
}