import { tFor } from "@/lib/i18n";

// the page is a client component, which can't set its own title
export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { t } = await tFor(params);
  return { title: `${t("Flight planner")} · Youth Soccer Rankings` };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
