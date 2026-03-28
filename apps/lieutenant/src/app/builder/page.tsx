export default async function BuilderPage({
  searchParams,
}: {
  searchParams: Promise<{ commander?: string }>;
}) {
  const { commander } = await searchParams;

  return (
    <div className="max-w-7xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Deck Builder</h1>
      <div className="grid grid-cols-[320px_1fr_280px] gap-6 h-[calc(100vh-12rem)]">
        {/* Card Search Panel */}
        <aside className="bg-white/5 rounded-xl p-4 overflow-y-auto">
          <h2 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">Card Search</h2>
          <input
            className="w-full bg-white/10 rounded-lg px-3 py-2 text-sm placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-white/30"
            placeholder="Search cards…"
          />
        </aside>

        {/* Deck List */}
        <section className="bg-white/5 rounded-xl p-4 overflow-y-auto">
          <h2 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">
            Deck (0/99){commander ? ` — ${commander}` : ''}
          </h2>
          {!commander && (
            <p className="text-white/30 text-sm">Select a commander to get started.</p>
          )}
        </section>

        {/* Recommendations Panel */}
        <aside className="bg-white/5 rounded-xl p-4 overflow-y-auto">
          <h2 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">Recommendations</h2>
          <p className="text-white/30 text-sm">Synergy suggestions will appear here.</p>
        </aside>
      </div>
    </div>
  );
}
