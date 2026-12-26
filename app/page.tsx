import { Downloader } from "@/components/downloader";

const STEPS = [
  "Copy the link to a public post, reel or story.",
  "Paste it above and tap Download.",
  "If there are several photos or videos, pick the ones you want.",
];

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-[480px] flex-1 px-6 pt-14 pb-16 sm:pt-24">
      <Downloader />

      <section aria-labelledby="how-it-works" className="mt-14 text-center">
        <h2 id="how-it-works" className="text-base font-bold">
          How it works
        </h2>
        <ol className="mt-3 list-inside list-decimal space-y-1.5 text-muted">
          {STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
    </main>
  );
}
