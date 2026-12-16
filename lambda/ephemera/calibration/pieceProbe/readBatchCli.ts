//
// Prints a piece's saved batches as one markdown page for reading (`readBatch.ts`): each cell's question, then each batch's reply. Files
// after `--as <label>` are one batch under that label (a payload split by cells); a file with no label is a batch of its own, labelled by
// its file name. From lambda/ephemera:
//
//   npm run calibration -- read-batch [--as <label>] <results.json>... [--as <label> <results.json>...] > reading.md
//
import { readFileSync } from 'fs'
import { basename } from 'path'
import { readBatchMarkdown, type LabelledBatch, type SavedBatch } from './readBatch'

export const main = async (args: readonly string[]): Promise<number> => {
    if (args.length === 0) {
        console.error('usage: npm run calibration -- read-batch [--as <label>] <results.json>... [--as <label> <results.json>...] > reading.md')
        return 1
    }
    // The saved response's body is a JSON string or an object, depending on how it was saved; a bare body is read as it is.
    const bodyOf = (path: string): SavedBatch => {
        const results = JSON.parse(readFileSync(path, 'utf8'))
        return typeof results.body === 'string' ? JSON.parse(results.body) : results.body ?? results
    }
    const batches = args.reduce<{ batches: LabelledBatch[]; label?: string }>(({ batches: done, label }, arg, index, all) => {
        if (arg === '--as') {
            return { batches: done, label: all[index + 1] }
        }
        if (index > 0 && all[index - 1] === '--as') {
            return { batches: [...done, { label: arg, bodies: [] }], label }
        }
        const body = bodyOf(arg)
        const last = done[done.length - 1]
        return label !== undefined && last?.label === label
            ? { batches: [...done.slice(0, -1), { label, bodies: [...last.bodies, body] }], label }
            : { batches: [...done, { label: basename(arg).replace(/-results\.json$/, '').replace(/\.json$/, ''), bodies: [body] }], label: undefined }
    }, { batches: [] }).batches.filter(({ bodies }) => bodies.length > 0)

    // Rendering builds fixture scenes, whose caches log to the console; the page alone goes to stdout.
    console.log = () => {}
    console.info = () => {}
    return readBatchMarkdown(batches).then((page) => {
        process.stdout.write(`${page}\n`)
        return 0
    })
}
