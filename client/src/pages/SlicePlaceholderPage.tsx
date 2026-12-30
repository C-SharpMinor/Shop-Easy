import { Link, useParams } from 'react-router';

interface SlicePlaceholderPageProps {
  title: string;
  sliceLabel: string;
}

export function SlicePlaceholderPage({ title, sliceLabel }: SlicePlaceholderPageProps) {
  const { slug } = useParams();

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-12">
      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
        <p className="text-xs font-semibold tracking-wide text-stone-500 uppercase">{sliceLabel}</p>
        <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-stone-950">
          {title}
        </h1>
        {slug ? (
          <p className="mt-2 text-sm text-stone-600">
            Route connected for tenant slug{' '}
            <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-stone-900">
              /{slug}
            </code>
            . This screen will be implemented in {sliceLabel}.
          </p>
        ) : null}

        <div className="mt-6">
          <Link
            id="back-to-home-link"
            to="/"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-stone-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-stone-800"
          >
            Back to ShopEasy Home
          </Link>
        </div>
      </div>
    </main>
  );
}
