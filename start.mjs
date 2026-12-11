import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('.', import.meta.url));
process.chdir(project);
if (!existsSync('node_modules/vite/package.json') || !existsSync('node_modules/three/package.json')) {
  const result = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['ci', '--no-audit', '--no-fund'], {stdio: 'inherit', shell: process.platform === 'win32'});
  if (result.status !== 0) process.exit(result.status || 1);
}
const {createServer} = await import('vite');
const server = await createServer({server: {host: '0.0.0.0', port: 5173}});
await server.listen();
server.printUrls();
