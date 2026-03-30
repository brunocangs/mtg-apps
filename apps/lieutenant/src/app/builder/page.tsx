import { BuilderShell } from './_components/BuilderShell';

export default async function BuilderPage({
  searchParams,
}: {
  searchParams: Promise<{ commander?: string }>;
}) {
  const { commander } = await searchParams;
  return <BuilderShell initialCommanderName={commander ?? ''} />;
}
