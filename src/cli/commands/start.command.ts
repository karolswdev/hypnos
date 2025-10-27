import * as path from 'node:path';
import type { Command } from 'commander';

import { runWorkflowQueue } from '../../workflows/index.js';
import { WebServer } from '../../infra/web/server.js';

const DEFAULT_SPEC_PATH = '.codemachine/inputs/specifications.md';

type StartCommandOptions = {
  spec?: string;
  webServer?: boolean;
  webPort?: number;
  webHost?: string;
  autoOpen?: boolean;
};

export function registerStartCommand(program: Command): void {
  program
    .command('start')
    .description('Run the workflow queue until completion (non-interactive)')
    .option('--spec <path>', 'Path to the planning specification file')
    .option('--web-server', 'Start the real-time web server for workflow visualization')
    .option('--web-port <port>', 'Port for the web server (default: 3000)', '3000')
    .option('--web-host <host>', 'Host for the web server (default: localhost)', 'localhost')
    .option('--auto-open', 'Automatically open browser when web server starts')
    .action(async (options: StartCommandOptions, command: Command) => {
      const cwd = process.env.CODEMACHINE_CWD || process.cwd();

      // Use command-specific --spec if provided, otherwise fall back to global --spec, then default
      const globalOpts = command.optsWithGlobals ? command.optsWithGlobals() : command.opts();
      const specPath = options.spec ?? globalOpts.spec ?? DEFAULT_SPEC_PATH;
      const specificationPath = path.resolve(cwd, specPath);

      console.log(`Starting workflow (spec: ${specificationPath})`);

      // Start web server if requested
      let webServer: WebServer | null = null;
      if (options.webServer) {
        try {
          webServer = new WebServer({
            cwd,
            port: parseInt(options.webPort || '3000'),
            host: options.webHost || 'localhost',
            autoOpen: options.autoOpen || false,
            enableCors: true,
          });
          await webServer.start();
          console.log(`📊 Web server running at http://${options.webHost || 'localhost'}:${options.webPort || '3000'}`);
        } catch (error) {
          console.error('Failed to start web server:', error instanceof Error ? error.message : String(error));
          // Continue with workflow even if web server fails
        }
      }

      try {
        await runWorkflowQueue({ cwd, specificationPath });
        console.log('\n✓ Workflow completed successfully');

        // Keep web server running if workflow completed
        if (webServer) {
          console.log('\n📊 Web server is still running. Press Ctrl+C to stop.');
          // Keep process alive
          process.on('SIGINT', async () => {
            console.log('\n🛑 Shutting down web server...');
            await webServer!.stop();
            process.exit(0);
          });

          // Prevent process from exiting
          setInterval(() => {}, 1000);
        } else {
          process.exit(0);
        }
      } catch (error) {
        console.error('\n✗ Workflow failed:', error instanceof Error ? error.message : String(error));

        if (webServer) {
          console.log('\n📊 Web server is still running. Press Ctrl+C to stop.');
          // Keep process alive for debugging
          process.on('SIGINT', async () => {
            console.log('\n🛑 Shutting down web server...');
            await webServer!.stop();
            process.exit(1);
          });

          // Prevent process from exiting
          setInterval(() => {}, 1000);
        } else {
          process.exit(1);
        }
      }
    });
}
