import variant from '@jitl/quickjs-singlefile-browser-release-sync'
import { newQuickJSWASMModuleFromVariant } from 'quickjs-emscripten-core'
import guest from './mapGuest.js?raw'

// No host functions or browser objects enter the guest. Only JSON crosses the bridge.
self.onmessage = async ({ data }) => {
  let vm: Awaited<ReturnType<typeof newQuickJSWASMModuleFromVariant>>['newContext'] extends () => infer C ? C | undefined : never
  try {
    const module = await newQuickJSWASMModuleFromVariant(variant)
    vm = module.newContext()
    const ctx = vm
    ctx.runtime.setMemoryLimit(32 * 1024 * 1024)
    ctx.runtime.setMaxStackSize(512 * 1024)
    const deadline = Date.now() + data.timeout
    ctx.runtime.setInterruptHandler(() => Date.now() > deadline)
    const bridge = ctx.unwrapResult(
      ctx.evalCode('(function(methods){\n' + guest + '\n})(' + JSON.stringify(data.methods) + ')'),
    )
    const runFn = ctx.getProp(bridge, 'run')
    const nextFn = ctx.getProp(bridge, 'nextMessage')
    const deliverFn = ctx.getProp(bridge, 'deliver')
    try {
      ctx.newString(String(data.code ?? '')).consume((arg) => {
        ctx.unwrapResult(ctx.callFunction(runFn, bridge, arg)).dispose()
      })
      for (;;) {
        ctx.unwrapResult(ctx.runtime.executePendingJobs())
        const msg = ctx.unwrapResult(ctx.callFunction(nextFn, bridge)).consume((value) => ctx.getString(value))
        if (msg.length > 512000) throw Error('Map script message too large')
        const request = JSON.parse(msg)
        if (request.done || request.error) {
          self.postMessage(request)
          break
        }
        const reply = await new Promise<string>((resolve) => {
          self.onmessage = (event) => resolve(event.data)
          self.postMessage(request)
        })
        ctx.newString(reply).consume((arg) => {
          ctx.unwrapResult(ctx.callFunction(deliverFn, bridge, arg)).dispose()
        })
      }
    } finally {
      deliverFn.dispose()
      nextFn.dispose()
      runFn.dispose()
      bridge.dispose()
    }
  } catch (err) {
    self.postMessage({ error: String(err).slice(0, 1000) })
  } finally {
    vm?.dispose()
  }
}
