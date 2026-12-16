import { readdirSync, readFileSync } from 'fs'
import { join, relative } from 'path'
import { CALIBRATION_COMMANDS, commandsText } from './commands'

const cliFiles = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (
    entry.isDirectory()
        ? cliFiles(join(dir, entry.name))
        : entry.name.endsWith('Cli.ts') ? [relative(__dirname, join(dir, entry.name))] : []
))

describe('the calibration command table', () => {
    it('gives every command a main', () => {
        Object.values(CALIBRATION_COMMANDS).forEach((command) => expect(typeof command.main).toBe('function'))
    })

    it('holds every CLI module under calibration, so none needs a script of its own', () => {
        const source = readFileSync(join(__dirname, 'commands.ts'), 'utf8')
        const imported = [...source.matchAll(/from '\.\/([^']+Cli)'/g)].map(([, path]) => `${path}.ts`).sort()
        expect(imported).toEqual(cliFiles(__dirname).sort())
        expect(imported).toHaveLength(Object.keys(CALIBRATION_COMMANDS).length)
    })

    it('leaves the package one calibration script', () => {
        const { scripts } = JSON.parse(readFileSync(join(__dirname, '..', 'package.json'), 'utf8')) as { scripts: Record<string, string> }
        const calibrationScripts = Object.entries(scripts).filter(([, script]) => /calibration\/\S*[cC]li\.ts/.test(script)).map(([name]) => name)
        expect(calibrationScripts).toEqual(['calibration'])
    })

    it('lists every command', () => {
        const text = commandsText()
        Object.keys(CALIBRATION_COMMANDS).forEach((name) => expect(text).toContain(`  ${name}  `))
    })
})
