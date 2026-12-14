//
// Runs one calibration payload on EphemeraCalibrationFunction (invokeProbe.ts), writes the response to <out.json>, and prints the
// function, status, duration and any FunctionError. From lambda/ephemera:
//
//   AWS_PROFILE=<profile> CALIBRATION_FUNCTION=<function name> npm run calibration -- invoke-probe <payload.json> <out.json>
//
// AWS_PROFILE is required, so the default credential chain is never used by accident. The region comes from the profile.
// Exits 1 on a FunctionError (the out file still holds its message) or a failed call.
//
import { LambdaClient } from '@aws-sdk/client-lambda'
import { invokeProbe, lambdaClientConfig, summaryLine } from './invokeProbe'

const USAGE = 'usage: AWS_PROFILE=<profile> CALIBRATION_FUNCTION=<function name> npm run calibration -- invoke-probe <payload.json> <out.json>'

export const main = async (args: readonly string[]): Promise<number> => {
    const [payloadPath, outPath] = args
    const functionName = process.env.CALIBRATION_FUNCTION
    if (!payloadPath || !outPath || args.length !== 2) {
        console.error(USAGE)
        return 1
    }
    if (!process.env.AWS_PROFILE) {
        console.error(`AWS_PROFILE is not set: give the calibration profile explicitly\n${USAGE}`)
        return 1
    }
    if (!functionName) {
        console.error(`CALIBRATION_FUNCTION is not set\n${USAGE}`)
        return 1
    }

    const client = new LambdaClient(lambdaClientConfig())
    return invokeProbe({ send: (command) => client.send(command), functionName, payloadPath, outPath }).then((result) => {
        console.log(summaryLine(result))
        return result.functionError ? 1 : 0
    })
}
