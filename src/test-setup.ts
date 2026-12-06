import 'fake-indexeddb/auto'
// jsdom: заглушки для API, которых нет в тестовой среде
if (!globalThis.requestAnimationFrame) globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => setTimeout(() => cb(performance.now()), 16)) as unknown as typeof requestAnimationFrame
if (!globalThis.cancelAnimationFrame) globalThis.cancelAnimationFrame = ((id: number) => clearTimeout(id)) as typeof cancelAnimationFrame
HTMLCanvasElement.prototype.getContext = (() => null) as unknown as HTMLCanvasElement['getContext']
