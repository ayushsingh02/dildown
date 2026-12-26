import { Downloader } from "@/components/downloader";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-[560px] flex-1 px-5 pt-24 pb-20 sm:px-6 sm:pt-32">
      <Downloader />

      <p className="mt-16 text-center text-2xl leading-snug font-extrabold tracking-[-0.03em] text-balance sm:-mx-12 sm:text-[1.75rem]">
        Paste the link and <span className="inline-block -rotate-2 rounded-lg bg-ink px-2 text-cream">keep yours</span>{" "}
        forever.
      </p>
    </main>
  );
}
