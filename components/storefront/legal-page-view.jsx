/**
 * Shared renderer for built-in/CMS legal pages.
 * @param {{ title: string; updatedAt?: string | null; content: string }} props
 */
export function LegalPageView({ title, updatedAt, content }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <header className="border-b border-primary/10 pb-6">
        <h1 className="text-4xl font-bold tracking-tight">{title}</h1>
        {updatedAt ? (
          <p className="mt-2 text-sm text-muted-foreground">Last updated {updatedAt}</p>
        ) : null}
      </header>
      <div
        className="prose prose-neutral mt-8 max-w-none"
        dangerouslySetInnerHTML={{ __html: content }}
      />
    </div>
  );
}
