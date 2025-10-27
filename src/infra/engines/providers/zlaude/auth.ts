import { stat, rm, writeFile, mkdir, readFile } from 'node:fs/promises';
import * as path from 'node:path';
import { homedir } from 'node:os';
import { execa } from 'execa';

import { expandHomeDir } from '../../../../shared/utils/index.js';
import { metadata } from './metadata.js';

/**
 * Check if CLI is installed
 */
async function isCliInstalled(command: string): Promise<boolean> {
  try {
    const result = await execa(command, ['--version'], { timeout: 3000, reject: false });
    if (typeof result.exitCode === 'number' && result.exitCode === 0) return true;
    const out = `${result.stdout ?? ''}\n${result.stderr ?? ''}`;
    if (/not recognized as an internal or external command/i.test(out)) return false;
    if (/command not found/i.test(out)) return false;
    if (/No such file or directory/i.test(out)) return false;
    return false;
  } catch {
    return false;
  }
}

export interface ZlaudeAuthOptions {
  zlaudeConfigDir?: string;
}

/**
 * Resolves the Zlaude config directory
 */
export function resolveZlaudeConfigDir(options?: ZlaudeAuthOptions): string {
  if (options?.zlaudeConfigDir) {
    return expandHomeDir(options.zlaudeConfigDir);
  }

  if (process.env.ZLAUDE_CONFIG_DIR) {
    return expandHomeDir(process.env.ZLAUDE_CONFIG_DIR);
  }

  // Default to ~/.zlaude
  return path.join(homedir(), '.zlaude');
}

/**
 * Gets the path to the zlaude config file
 */
export function getZlaudeConfigPath(configDir: string): string {
  return path.join(configDir, 'config');
}

/**
 * Checks if zlaude is authenticated (has API key)
 */
export async function isAuthenticated(options?: ZlaudeAuthOptions): Promise<boolean> {
  // Check if API key is set via environment variable
  if (process.env.ZLAUDE_API_KEY) {
    return true;
  }

  const configDir = resolveZlaudeConfigDir(options);
  const configPath = getZlaudeConfigPath(configDir);

  try {
    const configContent = await readFile(configPath, 'utf8');
    return configContent.includes('ZLAUDE_API_KEY=') &&
           !configContent.includes('ZLAUDE_API_KEY=your_api_key_here');
  } catch (_error) {
    return false;
  }
}

/**
 * Ensures zlaude is authenticated, running configure if needed
 */
export async function ensureAuth(options?: ZlaudeAuthOptions): Promise<boolean> {
  // Check if API key is already set via environment variable
  if (process.env.ZLAUDE_API_KEY) {
    return true;
  }

  // If already authenticated, nothing to do
  if (await isAuthenticated(options)) {
    return true;
  }

  if (process.env.CODEMACHINE_SKIP_AUTH === '1') {
    // Create a placeholder for testing/dry-run mode
    const configDir = resolveZlaudeConfigDir(options);
    const configPath = getZlaudeConfigPath(configDir);
    await mkdir(configDir, { recursive: true });
    await writeFile(configPath, 'ZLAUDE_API_KEY=test_key', { encoding: 'utf8' });
    return true;
  }

  // Check if CLI is installed
  const cliInstalled = await isCliInstalled(metadata.cliBinary);
  if (!cliInstalled) {
    console.error(`\n────────────────────────────────────────────────────────────`);
    console.error(`  ⚠️  ${metadata.name} CLI Not Installed`);
    console.error(`────────────────────────────────────────────────────────────`);
    console.error(`\nThe '${metadata.cliBinary}' command is not available.`);
    console.error(`Please install ${metadata.name} CLI first:\n`);
    console.error(`  ${metadata.installCommand}\n`);
    console.error(`────────────────────────────────────────────────────────────\n`);
    throw new Error(`${metadata.name} CLI is not installed.`);
  }

  // Run interactive configure via zlaude CLI
  console.log(`\nRunning Zlaude authentication...\n`);
  console.log(`Use 'zlaude --configure' to set up your z.ai API key.\n`);

  try {
    await execa('zlaude', ['--configure'], {
      stdio: 'inherit',
    });
  } catch (error) {
    const err = error as unknown as { code?: string; stderr?: string; message?: string };
    const stderr = err?.stderr ?? '';
    const message = err?.message ?? '';
    const notFound =
      err?.code === 'ENOENT' ||
      /not recognized as an internal or external command/i.test(stderr || message) ||
      /command not found/i.test(stderr || message) ||
      /No such file or directory/i.test(stderr || message);

    if (notFound) {
      console.error(`\n────────────────────────────────────────────────────────────`);
      console.error(`  ⚠️  ${metadata.name} CLI Not Found`);
      console.error(`────────────────────────────────────────────────────────────`);
      console.error(`\n'zlaude --configure' failed because the CLI is missing.`);
      console.error(`Please install ${metadata.name} CLI before trying again:\n`);
      console.error(`  ${metadata.installCommand}\n`);
      console.error(`────────────────────────────────────────────────────────────\n`);
      throw new Error(`${metadata.name} CLI is not installed.`);
    }

    console.error(`\n────────────────────────────────────────────────────────────`);
    console.error(`  ℹ️  Zlaude Authentication Notice`);
    console.error(`────────────────────────────────────────────────────────────`);
    console.error(`\nZlaude authentication failed. Please set up your API key manually:\n`);
    console.error(`  1. Run: zlaude --configure`);
    console.error(`  2. Or set environment variable: export ZLAUDE_API_KEY=<your-key>\n`);
    console.error(`────────────────────────────────────────────────────────────\n`);

    throw error;
  }

  // Verify authentication was successful
  if (await isAuthenticated(options)) {
    return true;
  }

  throw new Error('Zlaude authentication failed. Please check your API key configuration.');
}

/**
 * Clears all zlaude authentication data
 */
export async function clearAuth(options?: ZlaudeAuthOptions): Promise<void> {
  const configDir = resolveZlaudeConfigDir(options);
  const configPath = getZlaudeConfigPath(configDir);

  try {
    await rm(configPath, { force: true });
  } catch (_error) {
    // Ignore removal errors; treat as cleared
  }
}

/**
 * Returns the next auth menu action based on current auth state
 */
export async function nextAuthMenuAction(options?: ZlaudeAuthOptions): Promise<'login' | 'logout'> {
  return (await isAuthenticated(options)) ? 'logout' : 'login';
}