export default function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="px-4 pt-6">
      <h1 className="text-[1.35rem] font-bold tracking-tight text-stone-800">{title}</h1>
      {subtitle && <p className="mt-1 text-[0.85rem] leading-relaxed text-stone-500">{subtitle}</p>}
    </header>
  )
}
