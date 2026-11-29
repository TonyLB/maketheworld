//
// Runs one calibration payload on EphemeraCalibrationFunction (invokeProbe.ts), writes the response to <out.json>, and prints the
// function, status, duration and any FunctionError. From lambda/ephemera:
//
//   AWS_PROFILE=<profile> CALIBRATION_FUNCTION=<function name> npm run invoke-probe -- <payload.json> <out.json>
//
// AWS_PROFILE is required, so the default credential chain is never used by accident. The region comes from the profile.
// Exits 1 on a FunctionError (the out file still holds its message) or a failed call.
//
import { LambdaClient } from '@aws-sdk/client-lambda'
import { invokeProbe, lambdaClientConfig, summaryLine } from './invokeProbe'

const USAGE = 'usage: AWS_PROFILE=<profile> CALIBRATION_FUNCTION=<function name> npm run invoke-probe -- <payload.json> <out.json>'

const [payloadPath, outPath] = process.argv.slice(2)
const functionName = process.env.CALIBRATION_FUNCTION
if (!payloadPath || !outPath || process.argv.length !== 4) {
    console.error(USAGE)
    process.exit(1)
}
if (!process.env.AWS_PROFILE) {
    console.error(`AWS_PROFILE is not set: give the calibration profile explicitly\n${USAGE}`)
    process.exit(1)
}
if (!functionName) {
    console.error(`CALIBRATION_FUNCTION is not set\n${USAGE}`)
    process.exit(1)
}

const client = new LambdaClient(lambdaClientConfig())
invokeProbe({ send: (command) => client.send(command), functionName, payloadPath, outPath }).then((result) => {
    console.log(summaryLine(result))
    if (result.functionError) {
        process.exit(1)
    }
}).catch((error: unknown) => {
    console.error(error instanceof Error ? `${error.name}: ${error.message}` : String(error))
    process.exit(1)
})
