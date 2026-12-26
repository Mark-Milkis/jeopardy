import { cn } from '@/lib/utils';
import { Link, usePath } from '@/router';

const links = [
  ['/', 'Prototype'],
  ['/host', 'Host'],
  ['/board', 'Board'],
  ['/player', 'Player'],
  ['/guide', 'Style guide'],
] as const;

export function SiteHeader({ className, sections }: { className?: string; sections?: readonly (readonly [string, string])[] }) {
  const path = usePath();
  return (
    <header className={cn('z-40 border-b border-white/15 bg-studio-950/95 md:sticky md:top-0', className)}>
      <div className="mx-auto flex h-14 max-w-[1760px] items-center gap-4 px-4 sm:px-8">
        <Link to="/" className="inline-flex h-11 shrink-0 items-center font-display text-xl uppercase tracking-[0.04em] text-gold-bright">
          Practice Game
        </Link>
        <nav aria-label="Pages" className="-mr-4 flex min-w-0 flex-1 gap-1 overflow-x-auto pr-4 sm:mr-0 sm:pr-0">
          {links.map(([to, label]) => (
            <Link
              key={to}
              to={to}
              aria-current={path === to ? 'page' : undefined}
              className={cn(
                'inline-flex h-11 shrink-0 items-center rounded-md px-3 font-ui text-base font-bold uppercase tracking-[0.06em] transition-colors hover:bg-white/10 hover:text-white',
                path === to ? 'bg-white/10 text-gold-bright' : 'text-studio-200',
              )}
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
      {sections && (
        <div className="border-t border-white/10">
          <nav aria-label="Sections" className="mx-auto flex h-12 max-w-[1760px] gap-1 overflow-x-auto px-4 sm:px-8">
            {sections.map(([id, label]) => (
              <a
                key={id}
                href={`#${id}`}
                className="inline-flex h-11 shrink-0 items-center self-center rounded-md px-3 font-ui text-[0.9375rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground transition-colors hover:bg-white/10 hover:text-white"
              >
                {label}
              </a>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
