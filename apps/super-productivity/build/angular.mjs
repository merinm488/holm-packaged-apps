// Run Angular's pinned production web target with package-local file replacements.
// Upstream's workspace, sources, templates, and lockfile are not changed.
import { Architect } from '@angular-devkit/architect';
import { WorkspaceNodeModulesArchitectHost } from '@angular-devkit/architect/node';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';

// The pinned npm tree keeps devkit core under architect, not at the workspace root.
const require = createRequire(import.meta.resolve('@angular-devkit/architect'));
const { json, logging, workspaces } = require('@angular-devkit/core');
const { NodeJsSyncHost } = require('@angular-devkit/core/node');

const recipe = JSON.parse(readFileSync('.holm-build/recipe.json', 'utf8'));
const host = workspaces.createWorkspaceHost(new NodeJsSyncHost());
const { workspace } = await workspaces.readWorkspace(process.cwd(), host);
const architectHost = new WorkspaceNodeModulesArchitectHost(workspace, process.cwd());
const registry = new json.schema.CoreSchemaRegistry();
registry.addPostTransform(json.schema.transforms.addUndefinedDefaults);
const architect = new Architect(architectHost, registry);
const target = { project: 'sp2', target: 'build', configuration: 'productionWeb' };
const upstream = await architectHost.getOptionsForTarget(target);
const aliases = Object.values(recipe.build.add).filter((path) => /\/holm-alias\..+\.ts$/.test(path));
const replacements = aliases.map((withPath) => ({ replace: withPath.replace('/holm-alias.', '/'), with: withPath }));
// Angular otherwise type-checks both versions as roots (upstream includes app/**/*.ts).
const appConfig = JSON.parse(readFileSync(upstream.tsConfig, 'utf8'));
const tsConfig = '.holm-build/tsconfig.json';
writeFileSync(tsConfig, JSON.stringify({
  extends: '../' + upstream.tsConfig,
  exclude: [...appConfig.exclude.map((path) => '../src/' + path), ...replacements.map(({ replace }) => '../' + replace)],
}));
const logger = new logging.Logger('holm-angular');
const messages = logger.subscribe((message) => console.log(message.message));
const run = await architect.scheduleTarget(target, {
  sourceMap: false,
  baseHref: '/',
  define: { HOLM_WEB_BUILD: 'true' },
  tsConfig,
  fileReplacements: [...upstream.fileReplacements, ...replacements],
}, { logger });
try {
  if (!(await run.result).success) process.exitCode = 1;
} finally {
  messages.unsubscribe();
  await run.stop();
}
