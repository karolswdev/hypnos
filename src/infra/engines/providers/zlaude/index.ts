/**
 * Zlaude Engine
 *
 * Provides Zlaude CLI integration with similar interface to Claude engine.
 * Supports model mapping and authentication management via z.ai API keys.
 */

import type { EngineModule } from '../../core/base.js';
import { metadata } from './metadata.js';
import * as auth from './auth.js';
import { runZlaude } from './execution/index.js';

// Export all sub-modules
export * from './auth.js';
export * from './execution/index.js';
export { metadata };

// Export as EngineModule for auto-discovery
export default {
  metadata,
  auth,
  run: runZlaude,
} satisfies EngineModule;