import { HomeSearch } from './_components/HomeSearch';

export default function HomePage() {
  return (
    <div className="max-w-2xl mx-auto mt-16 text-center">
      <h1 className="text-4xl font-bold mb-4">Build better Commander decks</h1>
      <p className="text-white/60 text-lg mb-10">
        Lieutenant uses Scryfall card data and tagger synergies to help you find
        the right 99 for your commander.
      </p>
      <HomeSearch />
      <a href="/commanders" className="mt-6 inline-block text-sm text-white/30 hover:text-white/60 transition-colors">
        or browse commanders
      </a>
    </div>
  );
}
