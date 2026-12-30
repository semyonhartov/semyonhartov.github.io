import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { transform } from 'esbuild';

export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (err) {
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL?.startsWith('file:')
    ) {
      for (const ext of ['.ts', '.tsx']) {
        const candidate = new URL(specifier + ext, context.parentURL);
        if (fs.existsSync(fileURLToPath(candidate))) {
          return { url: candidate.href, shortCircuit: true };
        }
      }
    }
    throw err;
  }
}

export async function load(url, context, nextLoad) {
  if (url.startsWith('file:')) {
    const filePath = fileURLToPath(url);
    if (filePath.endsWith('.ts') || filePath.endsWith('.tsx')) {
      const source = fs.readFileSync(filePath, 'utf8');
      const { code } = await transform(source, {
        loader: filePath.endsWith('.tsx') ? 'tsx' : 'ts',
        format: 'esm',
        target: 'esnext',
        sourcemap: 'inline',
        sourcefile: filePath,
      });
      return { format: 'module', source: code, shortCircuit: true };
    }
  }
  return nextLoad(url, context);
}
