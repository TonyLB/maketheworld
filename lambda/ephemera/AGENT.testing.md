# Ephemera Lambda - Testing Patterns

## Overview

The Ephemera Lambda implements sophisticated testing patterns to handle the complexities of real-time event processing, WebSocket communication, and internal cache dependencies. The primary challenge addressed is effective unit testing of functions that depend on global singletons like `internalCache`.

## Usage - Running Tests

### **Test Commands for Ephemera Lambda**

The Ephemera Lambda uses **Jest** as its testing framework. Use these commands in this directory:

```bash
# Run all tests in watch mode (recommended for development)
npm run test

# Run all tests once (good for CI or verification)
npm run test -- --watchAll=false

# Run tests for a specific file
npm run test path/to/test.ts
```

**Note**: This lambda uses `npm run test` (not `npm test`) because it's a Jest-based package context, unlike the client which uses Vitest with `npm test`.

### Two ways a suite lies about being green

Both were found the expensive way and are recorded here because neither is visible from a passing run. (Recorded here 2026-08-23.)

**`npx tsc --noEmit` is not sufficient.** This package's `*.integration.test.ts` files sit **outside** `tsconfig`, so a rename or a signature change can typecheck clean and still break the suite. Run the real suite, not just the compiler. Integration tests mock collaborators by **path string** (`jest.mock('./manipulation/...')`), so after a rename or delete grep for the module's path as well as its exported symbol.

**After any change that makes a shared field required, run `npm run test -- --clearCache` once before believing a green suite.** `ts-jest` caches type-check results per unchanged file, so fixtures that omit the new field keep reporting PASS until the cache happens to evict. This was observed across three consecutive full-suite runs over two days (`344 passed`) while two suites were in fact broken, and they failed identically on a clean `HEAD` checkout --- **the files that break are exactly the ones you did not touch, which is exactly what the cache keys on.**

**Drift-sweep payoff tests.** The loop *drifted rows -> diagnostics finding -> heal -> second sweep reads 0* crosses two lambdas that cannot import each other, so it is tested in two legs over one shared scenario module (`packages/mtw-gateways/ts/ephemera/positions/containmentDriftScenarios.ts`). The ephemera leg is [`containmentDriftPayoff.integration.test.ts`](dataSource/positions/manipulation/containment/containmentDriftPayoff.integration.test.ts): findings are serialized with the real `DiagnosticsEventSerializer`, published on the real messageBus, healed by the real consumers and kernel, and only `ephemeraDB.transactWrite` and the cache reads are in memory. Its diagnostics counterpart is described in `lambda/diagnostics/AGENT.md`. That test and `invalidationCompleteness.integration.test.ts` each carry their own in-memory `transactWrite` fake; extract one shared helper if a third consumer appears.

For complete project-wide testing guidance, see **[Project-Level Testing Documentation](../../AGENT.md#testing-patterns)**.

## Test seams: parameter or module mock

**Choose the seam by the dependency's shape.**

- **Pass it as a parameter, with a typed default (`typeof realFn`)**, when it is a narrow call out to a service (a Bedrock invoke, a DynamoDB `transactWrite`, a client, a timeout) or a behaviour production callers vary (`messageBus`, `streamEvent`, `getCurrentHost`). The fake is type-checked, it replaces one function, and a parameter passed down a call chain lets a test of the top replace the bottom.
- **Module-mock it when it is a wide service read from deep in the call tree**, `internalCache` above all: `jest.mock('<relative path>/internalCache', ...)`, as about 80 test files do. A fake of it needs `as any` (the cache is a front for some 25 sub-caches), has to be passed through every layer, and a layer that misses it silently reads the real cache. No production caller ever passes a different cache, so such a parameter exists only for tests.

Before designing a seam, check how other tests already handle the dependency.

**Shelved: the last two `internalCacheOverride` parameters.** [`perception/index.ts`](perception/index.ts) and [`dataSource/state/computeDefaultMarksForRoom.ts`](dataSource/state/computeDefaultMarksForRoom.ts) still take one; move their tests to a module mock and drop the parameter. **Trigger:** the next change to either function or its test.

## Testing Strategy for Real-Time Systems

### **Event Processing Testing**

The Ephemera Lambda's event-driven architecture requires specific testing approaches:

#### **Message Bus Testing**
- **Mock Message Bus**: Create controlled message bus instances for testing event cascades
- **Event Sequence Testing**: Verify correct order of message bus operations
- **Cascade Testing**: Test complex workflows that span multiple message types

#### **WebSocket Communication Testing**
- **Connection Mocking**: Mock WebSocket API Gateway interactions
- **Message Delivery Testing**: Verify correct routing of messages to character connections
- **Error Handling**: Test connection failure and retry scenarios

#### **Character Presence Testing**
- **Presence Filtering**: Test perception-driven processing with various character presence scenarios
- **Room State Testing**: Verify character location tracking and room updates
- **Multi-Character Scenarios**: Test interactions between multiple characters in the same room

### **Performance Testing Considerations**

#### **Cache Performance**
- **Cache Hit/Miss Testing**: Verify cache behavior under different load scenarios
- **Invalidation Testing**: Test cache clearing and refresh patterns
- **Memory Usage**: Monitor cache memory consumption in test scenarios

#### **Event Processing Latency**
- **Message Processing Speed**: Test event processing time under various loads
- **Batch Processing**: Verify efficient handling of bulk message updates
- **Connection Scaling**: Test behavior with multiple concurrent character connections

## Migration Testing Strategy

### **Legacy System Testing**

During the Variable/Computed/Action system removal:

#### **Regression Testing**
- **Functional Preservation**: Ensure core functionality remains intact during migration
- **Performance Baseline**: Maintain performance benchmarks throughout transition
- **Character Interaction Preservation**: Verify character interactions continue working

#### **Transition Testing**
- **Gradual Migration**: Test incremental removal of legacy patterns
- **Fallback Testing**: Verify graceful handling of mixed legacy/new content
- **Data Migration**: Test conversion of existing content to new patterns

### **New Architecture Testing**

For the example-driven replacement system:

#### **AI Integration Testing**
- **Example Processing**: Test AI interpretation of content examples
- **Response Generation**: Verify AI-generated character interactions
- **Performance Impact**: Monitor computational costs of AI processing

#### **Simplified State Testing**
- **State Management**: Test new streamlined state management patterns
- **Event Processing**: Verify simplified event flows
- **Content Consistency**: Ensure content integrity in new system

## Related Documentation

- **[Main Lambda Documentation](AGENT.md)**: Complete Ephemera Lambda overview and architecture
- **[Event Flow Documentation](AGENT.event.md)**: Event processing patterns that require testing
- **[Perception System](perception/AGENT.md)**: Perception processing testing considerations
- **[Internal Cache System](internalCache/AGENT.md)**: Caching architecture testing patterns

## Development Notes

### **Current Testing Infrastructure**
- **Jest Configuration**: Standard Jest setup with TypeScript support
- **Existing Test Files**: Several functions already have test coverage using dependency injection
- **Mock Patterns**: Established patterns for mocking AWS services and internal dependencies

### **Testing Philosophy**
This pattern significantly improves test reliability and maintainability while keeping production code clean and performant. The dependency injection approach enables comprehensive testing of complex event flows while maintaining the architectural integrity of the perception-driven processing system.

The testing patterns documented here provide the foundation for systematic testing during the Variable/Computed/Action migration and the transition to example-driven content management.
