import { useAdminContext } from './adminContext';

interface AdminSectionPlaceholderProps {
  title: string;
  sliceLabel: string;
  description: string;
}

export function AdminSectionPlaceholder({
  title,
  sliceLabel,
  description,
}: AdminSectionPlaceholderProps) {
  const { vendor } = useAdminContext();

  return (
    <section className="rounded-3xl border border-stone-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      <p className="text-xs font-semibold tracking-wider text-emerald-700 uppercase">
        Authenticated · {sliceLabel}
      </p>
      <h1 className="font-display mt-1.5 text-2xl font-extrabold tracking-tight text-stone-950">
        {title}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-stone-600">{description}</p>

      <dl className="mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-stone-100 bg-stone-50 p-4 text-xs">
        <div>
          <dt className="text-stone-500">Store</dt>
          <dd className="mt-0.5 font-semibold text-stone-900">{vendor.name}</dd>
        </div>
        <div>
          <dt className="text-stone-500">Tenant Slug</dt>
          <dd className="mt-0.5 font-mono font-semibold text-stone-900">/{vendor.slug}</dd>
        </div>
      </dl>
    </section>
  );
}
