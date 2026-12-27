import { readdirSync } from 'node:fs';
import { posix, sep } from 'node:path';

export function runtimeFiles(entry) {
    const sources = readdirSync(new URL('../src/', import.meta.url), { recursive: true });
    return [entry, ...sources.filter(name => name.endsWith('.js'))
        .map(name => 'src/' + name.split(sep).join('/')).sort()];
}

export function resolveModule(file, specifier) {
    if (!specifier.startsWith('./') && !specifier.startsWith('../')) {
        throw Error('Expected relative module in ' + file + ': ' + specifier);
    }
    return posix.join(posix.dirname(file), specifier);
}
