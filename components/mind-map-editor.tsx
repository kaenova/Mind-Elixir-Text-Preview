"use client"

import * as React from "react"
import { useTheme } from "next-themes"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { Separator } from "@/components/ui/separator"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

// ─── Types ────────────────────────────────────────────────────────────────────

type Direction = 0 | 1 | 2 // 0=LEFT  1=RIGHT  2=SIDE(both)

type MindElixirInstance = {
  init: (data: unknown) => void
  refresh: (data?: unknown) => void
  toCenter: () => void
  scale: (factor: number) => void
  nodes: HTMLElement
  direction: number
}

// ─── Constants ────────────────────────────────────────────────────────────────

const DIRECTIONS: { value: Direction; label: string; icon: React.ReactNode }[] =
  [
    { value: 0, label: "Left", icon: <LayoutLeftIcon /> },
    { value: 2, label: "Both Sides", icon: <LayoutSideIcon /> },
    { value: 1, label: "Right", icon: <LayoutRightIcon /> },
  ]

const DEFAULT_TEXT = `- Mind Elixir
  - What is it?
    - Open source mind map library
    - Framework agnostic
    - Lightweight & fast
  - Features
    - Drag & drop editing
    - Keyboard shortcuts
    - Custom themes
    - Export to image
  - Use Cases
    - Brainstorming
    - Project planning
    - Note taking
    - Knowledge mapping`

// ─── Component ────────────────────────────────────────────────────────────────

export function MindMapEditor() {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)
  const [text, setText] = React.useState(DEFAULT_TEXT)
  const [direction, setDirection] = React.useState<Direction>(2)
  const [error, setError] = React.useState<string | null>(null)
  const [exporting, setExporting] = React.useState(false)
  const [dialogOpen, setDialogOpen] = React.useState(false)

  const mapRef = React.useRef<HTMLDivElement>(null)
  const mindRef = React.useRef<MindElixirInstance | null>(null)
  const initRef = React.useRef(false)

  // Avoid hydration mismatch for theme icon
  React.useEffect(() => setMounted(true), [])

  // Initialize Mind Elixir once on mount
  React.useEffect(() => {
    if (initRef.current || !mapRef.current) return
    initRef.current = true

    const initMind = async () => {
      const MindElixir = (await import("mind-elixir")).default
      const { plaintextToMindElixir } =
        await import("mind-elixir/plaintextConverter")

      const mind = new MindElixir({
        el: mapRef.current!,
        direction: 2,
        toolBar: false,
        keypress: false,
        contextMenu: false,
        overflowHidden: false,
      }) as unknown as MindElixirInstance

      try {
        const data = plaintextToMindElixir(text)
        mind.init(data)
        mindRef.current = mind
        setError(null)
      } catch {
        setError("Invalid mind map format")
      }
    }

    initMind()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Update mind map when text changes (debounced 300 ms)
  React.useEffect(() => {
    if (!mindRef.current) return

    const id = setTimeout(async () => {
      try {
        const { plaintextToMindElixir } =
          await import("mind-elixir/plaintextConverter")
        const data = plaintextToMindElixir(text)
        mindRef.current!.refresh(data)
        setError(null)
      } catch {
        setError("Invalid mind map format")
      }
    }, 300)

    return () => clearTimeout(id)
  }, [text])

  // ── Handlers ────────────────────────────────────────────────────────────────

  const handleDirectionChange = (dir: Direction) => {
    setDirection(dir)
    if (!mindRef.current) return
    mindRef.current.direction = dir
    mindRef.current.refresh()
    mindRef.current.toCenter()
  }

  // Fix: use "jpeg" (valid MIME subtype) and force file extension via filename
  const handleExport = async (format: "png" | "jpeg") => {
    if (!mindRef.current) return
    setExporting(true)
    try {
      const { snapdom } = await import("@zumer/snapdom")
      const result = await snapdom(mindRef.current.nodes)
      await result.download({
        type: format,
        filename: `mind-map.${format === "jpeg" ? "jpg" : "png"}`,
        backgroundColor: "#ffffff",
      })
    } catch (err) {
      console.error("Export failed:", err)
    } finally {
      setExporting(false)
    }
  }

  const isDark = mounted && resolvedTheme === "dark"

  // ── Layout ──────────────────────────────────────────────────────────────────

  return (
    // Root: fixed to viewport, no overflow
    <div className="flex h-svh flex-col overflow-hidden">
      {/* ── Top bar ──────────────────────────────────────────────────────── */}
      <header className="flex h-12 shrink-0 items-center gap-2 border-b px-4">
        <BrainIcon className="size-5 shrink-0 text-primary" />
        <span className="text-sm font-semibold">Mind Elixir</span>
        <span className="text-muted-foreground/50">·</span>
        <span className="text-xs text-muted-foreground">Text Based</span>
        <span className="text-muted-foreground/50">·</span>
        <span className="text-xs text-muted-foreground">Online Preview</span>

        <div className="ml-auto">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => setTheme(isDark ? "light" : "dark")}
                aria-label="Toggle theme"
              >
                {isDark ? <SunIcon /> : <MoonIcon />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              Switch to {isDark ? "light" : "dark"} mode
            </TooltipContent>
          </Tooltip>
        </div>
      </header>

      {/* ── Main split ───────────────────────────────────────────────────── */}
      {/*
          min-h-0 is required so this flex child doesn't push past the
          viewport height. Without it flex children ignore their parent's
          bounded height and the mind map overflows the screen.
      */}
      
      {/* ── Expand editor dialog ──────────────────────────────────────────── */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent
          className={cn(
            "flex flex-col gap-3 w-screen",
            "h-[80vh]" // explicit height so textarea can flex-1 inside
          )}
        >
          <DialogHeader>
            <DialogTitle>Edit Mind Map</DialogTitle>
          </DialogHeader>
          {/* min-h-0 + flex-1 so the textarea fills the remaining dialog height */}
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            autoFocus
            className="min-h-0 flex-1 w-max resize-none rounded-lg border border-input bg-transparent p-3 font-mono text-sm leading-relaxed outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
            placeholder="Enter mind map text…"
          />
        </DialogContent>
      </Dialog>
      
      <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
        {/* ── Left panel: text input ───────────────────────────────────── */}
        <ResizablePanel defaultSize={35} minSize={20} >
          <div className="flex h-full flex-col overflow-hidden">
            {/* Toolbar */}
            <div className="flex h-10 shrink-0 items-center gap-1 border-b px-3">
              <h2 className="flex-1 text-sm font-medium">Plaintext Input</h2>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => setDialogOpen(true)}
                    aria-label="Expand editor"
                  >
                    <ExpandIcon />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Expand editor</TooltipContent>
              </Tooltip>
            </div>

            {/* Textarea — absolute fill so it can never grow the panel */}
            <div className="relative min-h-0 flex-1 overflow-hidden">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                spellCheck={false}
                className="absolute inset-0 resize-none border-none bg-transparent p-3 font-mono text-sm leading-relaxed outline-none focus:ring-0"
                placeholder="Enter mind map text…"
              />
            </div>

            {/* Error strip */}
            {error && (
              <div className="shrink-0 border-t px-3 py-2 text-xs text-destructive">
                {error}
              </div>
            )}
          </div>
        </ResizablePanel>

        <ResizableHandle withHandle />

        {/* ── Right panel: preview ─────────────────────────────────────── */}
        <ResizablePanel defaultSize={65}>
          <div className="flex h-full flex-col overflow-hidden">
            {/* Toolbar */}
            <div className="flex h-10 shrink-0 items-center gap-1 border-b px-2">
              <h2 className="mr-1 text-sm font-medium">Preview</h2>
              <Separator orientation="vertical" className="mx-1 h-5" />

              {/* Direction switcher */}
              {DIRECTIONS.map((d) => (
                <Tooltip key={d.value}>
                  <TooltipTrigger asChild>
                    <Button
                      variant={direction === d.value ? "secondary" : "ghost"}
                      size="icon-xs"
                      onClick={() => handleDirectionChange(d.value)}
                      aria-label={d.label}
                    >
                      {d.icon}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{d.label}</TooltipContent>
                </Tooltip>
              ))}

              <Separator orientation="vertical" className="mx-1 h-5" />

              {/* View controls */}
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => mindRef.current?.toCenter()}
                  >
                    <CenterIcon />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Center view</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => mindRef.current?.scale(1.25)}
                  >
                    <ZoomInIcon />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Zoom in</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => mindRef.current?.scale(0.8)}
                  >
                    <ZoomOutIcon />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Zoom out</TooltipContent>
              </Tooltip>

              <Separator orientation="vertical" className="mx-1 h-5" />

              {/* Export */}
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => handleExport("png")}
                    disabled={exporting}
                  >
                    <DownloadIcon />
                    PNG
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Export as PNG</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => handleExport("jpeg")}
                    disabled={exporting}
                  >
                    <DownloadIcon />
                    JPG
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Export as JPG</TooltipContent>
              </Tooltip>
            </div>

            {/*
                Mind map container.
                overflow-hidden clips the SVG so it never pushes past the
                panel boundary. Mind Elixir pans via CSS transform on an
                inner div so clipping the outer el is safe.
            */}
            <div ref={mapRef} className="min-h-0 flex-1 overflow-hidden" />
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  )
}

// ─── Icons ────────────────────────────────────────────────────────────────────

function BrainIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-4", className)}
    >
      <path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z" />
      <path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z" />
      <path d="M15 13a4.5 4.5 0 0 1-3-4 4.5 4.5 0 0 1-3 4" />
      <path d="M17.599 6.5a3 3 0 0 0 .399-1.375" />
      <path d="M6.003 5.125A3 3 0 0 0 6.401 6.5" />
      <path d="M3.477 10.896a4 4 0 0 1 .585-.396" />
      <path d="M19.938 10.5a4 4 0 0 1 .585.396" />
      <path d="M6 18a4 4 0 0 1-1.967-.516" />
      <path d="M19.967 17.484A4 4 0 0 1 18 18" />
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  )
}

function SunIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
  )
}

function ExpandIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M15 3h6v6" />
      <path d="M9 21H3v-6" />
      <path d="M21 3 13.5 10.5" />
      <path d="M3 21l7.5-7.5" />
    </svg>
  )
}

// Layout direction icons
function LayoutLeftIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="2" y="10" width="5" height="4" rx="1" />
      <rect x="10" y="4" width="5" height="4" rx="1" />
      <rect x="10" y="16" width="5" height="4" rx="1" />
      <path d="M7 12h3" />
      <path d="M10 6H8.5a1.5 1.5 0 0 0 0 3H10" />
      <path d="M10 18H8.5a1.5 1.5 0 0 1 0-3H10" />
    </svg>
  )
}

function LayoutRightIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="17" y="10" width="5" height="4" rx="1" />
      <rect x="9" y="4" width="5" height="4" rx="1" />
      <rect x="9" y="16" width="5" height="4" rx="1" />
      <path d="M17 12h-3" />
      <path d="M14 6h1.5a1.5 1.5 0 0 1 0 3H14" />
      <path d="M14 18h1.5a1.5 1.5 0 0 0 0-3H14" />
    </svg>
  )
}

function LayoutSideIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="9" y="10" width="6" height="4" rx="1" />
      <rect x="1" y="4" width="5" height="4" rx="1" />
      <rect x="18" y="4" width="5" height="4" rx="1" />
      <rect x="1" y="16" width="5" height="4" rx="1" />
      <rect x="18" y="16" width="5" height="4" rx="1" />
      <path d="M9 12H6" />
      <path d="M15 12h3" />
      <path d="M6 6h3a1.5 1.5 0 0 1 0 3H6" />
      <path d="M18 6h-3a1.5 1.5 0 0 0 0 3h3" />
      <path d="M6 18h3a1.5 1.5 0 0 0 0-3H6" />
      <path d="M18 18h-3a1.5 1.5 0 0 1 0-3h3" />
    </svg>
  )
}

function CenterIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
    </svg>
  )
}

function ZoomInIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="11" cy="11" r="8" />
      <line x1="21" x2="16.65" y1="21" y2="16.65" />
      <line x1="11" x2="11" y1="8" y2="14" />
      <line x1="8" x2="14" y1="11" y2="11" />
    </svg>
  )
}

function ZoomOutIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="11" cy="11" r="8" />
      <line x1="21" x2="16.65" y1="21" y2="16.65" />
      <line x1="8" x2="14" y1="11" y2="11" />
    </svg>
  )
}

function DownloadIcon() {
  return (
    <svg
      data-icon="inline-start"
      xmlns="http://www.w3.org/2000/svg"
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" x2="12" y1="15" y2="3" />
    </svg>
  )
}
