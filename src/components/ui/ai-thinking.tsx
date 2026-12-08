import "./ai-thinking.css"

type AIThinkingProps = {
  size?: number
  color?: string
  label?: string
  showLabel?: boolean
  className?: string
}

export function AIThinking({
  size = 40,
  color = "#F472B6",
  label = "Berpikir...",
  showLabel = true,
  className = "",
}: AIThinkingProps) {
  return (
    <div
      className={`ai-thinking ${className}`}
      role="status"
      aria-label={label}
      style={{ "--ai-size": `${size}px`, "--ai-color": color } as React.CSSProperties}
    >
      <div className="ai-thinking-spinner" aria-hidden="true">
        {Array.from({ length: 8 }).map((_, index) => (
          <span
            key={index}
            className="ai-thinking-petal"
            style={{
              transform: `rotate(${index * 45}deg)`,
              animationDelay: `${index * -0.12}s`,
            }}
          />
        ))}
      </div>

      {showLabel && <span className="ai-thinking-label">{label}</span>}
    </div>
  )
}
