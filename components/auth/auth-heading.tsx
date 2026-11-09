export function AuthHeading({ title, description }: { title: string; description?: string }) {
  return (
    <div className="mb-6 text-center">
      <h1 className="mb-2 text-2xl font-bold">{title}</h1>
      {description && <p className="text-sm text-text-secondary">{description}</p>}
    </div>
  );
}

export function AuthDivider({ label }: { label: string }) {
  return (
    <div className="my-5 flex items-center text-2xs text-text-muted before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
      <span className="px-3">{label}</span>
    </div>
  );
}
