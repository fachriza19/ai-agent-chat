"use client"

import { AIThinking } from "@/components/ui/ai-thinking"
import FluidOrb from "@/components/ui/fluid-orb"
import type { AgentPhase } from "@/lib/chat-store"
import { cn } from "@/lib/utils"

// The accent green, a shade darker: the shader blends it halfway to white. Hex because the shader cannot read CSS variables.
const ORB_COLOR = "#3f9a3a"

type AgentOrbProps = {
  size: number
  phase?: AgentPhase
  /**
   * Animated orbs each hold a WebGL context and browsers allow about 16 per page, so
   * only the empty state and the latest reply are live. The rest use a still gradient.
   */
  live?: boolean
  className?: string
}

/**
 * The agent's face. FluidOrb has no state prop, so thinking switches to AIThinking, and
 * a breathing motion marks the streaming phase.
 */
export function AgentOrb({ size, phase, live = false, className }: AgentOrbProps) {
  const shared = cn(
    "shrink-0 rounded-full ring-1 ring-foreground/10",
    phase === "streaming" && "motion-safe:animate-breathe",
    className
  )

  if (phase === "thinking") {
    // Hidden from screen readers because WorkingStatus already says what is happening.
    return (
      <div aria-hidden className={cn("flex shrink-0 self-start", className)}>
        <AIThinking size={size} color="var(--signal)" showLabel={false} />
      </div>
    )
  }
  if (live) return <FluidOrb aria-hidden size={size} color={ORB_COLOR} className={shared} />
  return (
    <div
      aria-hidden
      className={shared}
      style={{
        width: size,
        height: size,
        background: `linear-gradient(to bottom, #f4f4f5 20%, color-mix(in srgb, ${ORB_COLOR} 50%, #f4f4f5) 50%, ${ORB_COLOR} 85%)`,
      }}
    />
  )
}
