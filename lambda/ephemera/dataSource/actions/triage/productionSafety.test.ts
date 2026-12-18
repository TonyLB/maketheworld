//
// Triage's production code, and the plan model under it, import nothing from calibration (steelThreadPipeline Slice 1): calibration is
// tooling, never deployed into the command path. The study imports these files, never the other way round.
//
import { readdirSync, readFileSync } from 'fs'
import { join, resolve } from 'path'

const ACTIONS = resolve(__dirname, '..')
const FILES = [
    ...['triage', 'actionPlan'].flatMap((folder) => readdirSync(join(ACTIONS, folder)).filter((name) => name.endsWith('.ts')).map((name) => join(folder, name))),
    join('sceneProse', 'sceneView.ts'),
]

const calibrationImports = (path: string): string[] =>
    [...readFileSync(join(ACTIONS, path), 'utf8').matchAll(/(?:from|import|require\()\s*['"]([^'"]+)['"]/g)]
        .map(([, specifier]) => specifier)
        .filter((specifier) => /(^|\/)calibration(\/|$)/.test(specifier))

describe('triage\'s production code imports nothing from calibration', () => {
    it('reads some files', () => {
        expect(FILES.length).toBeGreaterThan(10)
    })

    it.each(FILES)('%s', (path) => {
        expect(calibrationImports(path)).toEqual([])
    })
})
