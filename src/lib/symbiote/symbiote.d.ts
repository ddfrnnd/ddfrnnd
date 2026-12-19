export interface SymbioteOptions {
  /** Milliseconds per sweep. Use zero to switch instantly. */
  duration?: number
  /** Defaults to "symbiote-theme". Use null to disable persistence and tab sync. */
  storageKey?: string | null
  /** Optional single class to toggle on the document root. */
  darkClass?: string | null
  /** Called after applying the initial, local or synced theme. */
  onApply?: (dark: boolean) => void
  /** Override the color wash for artwork that needs custom compositing. */
  createWash?: (
    canvas: HTMLCanvasElement, spreading: boolean, width: number, height: number
  ) => ((boundary: Path2D, edge: CanvasRenderingContext2D) => void) | null
}

export interface SymbioteController {
  /** Switch themes or reverse the current animation. */
  toggle(): void
  /** Finish any transition, detach listeners and restore the original aria-pressed. */
  destroy(): void
}

/** Attach to a mounted HTML element or a matching selector in the current document. */
export function symbiote(target: string | HTMLElement, options?: SymbioteOptions): SymbioteController
