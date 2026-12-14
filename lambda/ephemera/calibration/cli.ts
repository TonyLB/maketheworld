//
// The calibration tools under one script (AGENT.md, "Commands"). From lambda/ephemera:
//
//   npm run calibration -- <command> [args…]
//   npm run calibration                       (lists the commands)
//
// Each command is a CLI module exporting `main(args)`, which returns the exit code; a thrown error prints and exits 1.
//
import { commandsText, CALIBRATION_COMMANDS } from './commands'

const [name, ...args] = process.argv.slice(2)
const command = name === undefined ? undefined : CALIBRATION_COMMANDS[name]
if (command === undefined) {
    console.error(`${name === undefined ? '' : `unknown command ${name}\n`}usage: npm run calibration -- <command> [args…]\n\n${commandsText()}`)
    process.exit(name === undefined ? 0 : 1)
}
Promise.resolve()
    .then(() => command.main(args))
    .then((code) => process.exit(code))
    .catch((error: unknown) => {
        console.error(error instanceof Error ? `${error.name}: ${error.message}` : String(error))
        process.exit(1)
    })
