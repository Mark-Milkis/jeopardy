declare const __APP_VERSION__: string;

export function VersionBadge({ compact = false }: { compact?: boolean }) {
  const [number, development] = __APP_VERSION__.split('-');
  return (
    <span className="font-medium tabular-nums wrap-anywhere" title={compact ? `v${__APP_VERSION__}` : undefined}>
      v{compact && development ? `${number} dev` : __APP_VERSION__}
    </span>
  );
}
