// Which goal path to continue, and its next step. Import-free for the tests.
export interface PathInfo { id: string; title: string; steps: { topic: string; merged: string[]; name: string; url: string; minutes?: number }[] }
export interface Resume { path: PathInfo; done: number; next: PathInfo['steps'][number] }

/** The path used last, if it's unfinished; else the unfinished one furthest along. Nothing until a path is started. */
export function resume(paths: PathInfo[], isDone: (topic: string, merged: string[]) => boolean, last?: string | null): Resume | undefined {
    const open = paths.map(path => ({ path, done: path.steps.filter(s => isDone(s.topic, s.merged)).length, next: path.steps.find(s => !isDone(s.topic, s.merged)) }))
        .filter((x): x is Resume => !!x.next);
    return open.find(x => x.path.id === last) ?? open.filter(x => x.done > 0).sort((a, b) => b.done - a.done)[0];
}
