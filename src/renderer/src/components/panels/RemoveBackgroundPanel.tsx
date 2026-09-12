import React from 'react'
import { Check, Gauge, Leaf, Scissors, ShieldCheck } from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'
import { cn } from '../../lib/utils'
import { OutputNamingSection } from '../ui/OutputNamingSection'
import { Toggle } from '../ui/Toggle'

const EDGE_OPTIONS = [
  { id: 'detail', label: 'Fine detail', help: 'Hair, fur, translucent edges', icon: Leaf },
  { id: 'balanced', label: 'Balanced', help: 'Best default for most images', icon: Gauge },
  { id: 'crisp', label: 'Clean cut', help: 'Products and graphic assets', icon: Scissors },
] as const

export const RemoveBackgroundPanel: React.FC = () => {
  const { backgroundSettings, updateBackgroundSettings } = useAppStore()

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="text-[15px] font-semibold text-text">Remove Background</h3>
        <p className="mt-1 text-[13px] text-text-muted">
          Local AI cutouts with soft, editable transparency.
        </p>
      </div>

      <div className="h-px bg-border/10" />

      <div className="flex items-start gap-3 border-b border-border/10 pb-5">
        <ShieldCheck size={17} className="mt-0.5 shrink-0 text-text-muted" strokeWidth={1.7} />
        <div>
          <p className="text-[13px] font-medium text-text">Runs on this device</p>
          <p className="mt-1 text-[11px] leading-relaxed text-text-subtle">
            The AI model loads once, then stays available offline.
          </p>
        </div>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-[13px] text-text-muted">Edge treatment</legend>
        {EDGE_OPTIONS.map(({ id, label, help, icon: Icon }) => {
          const selected = backgroundSettings.edge === id

          return (
            <button
              type="button"
              key={id}
              onClick={() => updateBackgroundSettings({ edge: id })}
              aria-pressed={selected}
              className={cn(
                'group flex min-h-[54px] w-full items-center gap-3 rounded-lg border px-3 text-left transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/35',
                selected
                  ? 'border-border/35 bg-text/[0.055]'
                  : 'border-transparent bg-transparent hover:border-border/20 hover:bg-text/[0.025]'
              )}
            >
              <Icon
                size={17}
                strokeWidth={1.65}
                className={cn(
                  'shrink-0',
                  selected ? 'text-text' : 'text-text-subtle group-hover:text-text-muted'
                )}
              />
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-medium text-text">{label}</span>
                <span className="mt-0.5 block truncate text-[11px] text-text-subtle">{help}</span>
              </span>
              <Check
                size={15}
                strokeWidth={1.9}
                aria-hidden={!selected}
                // Always laid out, only painted when selected: a conditional
                // check would resize the label column and wrap the help text.
                className={cn('shrink-0 text-text', selected ? 'opacity-100' : 'opacity-0')}
              />
            </button>
          )
        })}
      </fieldset>

      <div className="border-y border-border/10 py-4">
        <Toggle
          checked={backgroundSettings.preserveShadows}
          onChange={(preserveShadows) => updateBackgroundSettings({ preserveShadows })}
          label="Keep natural shadows"
          description="Retains faint floor shadows and motion softness"
        />
      </div>

      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[13px] text-text-muted">Processing quality</p>
          <p className="mt-1 text-[11px] leading-relaxed text-text-subtle">
            Best handles difficult edges
          </p>
        </div>
        <div className="segmented-control grid shrink-0 grid-cols-2 gap-0.5 rounded-lg p-0.5">
          {(['small', 'medium'] as const).map((model) => (
            <button
              type="button"
              key={model}
              onClick={() => updateBackgroundSettings({ model })}
              aria-pressed={backgroundSettings.model === model}
              className={cn(
                'h-8 rounded-md px-3 text-[11px] font-medium transition-colors',
                backgroundSettings.model === model
                  ? 'segmented-control__item--active text-text'
                  : 'text-text-subtle hover:text-text-muted'
              )}
            >
              {model === 'small' ? 'Fast' : 'Best'}
            </button>
          ))}
        </div>
      </div>

      <OutputNamingSection />
    </div>
  )
}
