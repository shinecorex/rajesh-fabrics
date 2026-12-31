export default function PolicyPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="font-display text-4xl text-navy-800">{title}</h1>
      <div className="mt-8 space-y-4 text-sm leading-relaxed text-charcoal-900/80">{children}</div>
    </div>
  );
}
