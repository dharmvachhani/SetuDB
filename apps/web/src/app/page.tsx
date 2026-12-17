export default function Home() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-24">
      <p className="text-sm font-semibold text-indigo-400">SetuDB / Development preview</p>
      <h1 className="mt-6 text-4xl font-semibold tracking-tight">
        Your database. Your AI. Your rules.
      </h1>
      <p className="mt-6 text-lg text-slate-300">
        An open-source AI Database Gateway, built for governed access.
      </p>
      <section className="mt-12 border-t border-slate-700 pt-6" aria-labelledby="status">
        <h2 id="status" className="text-xl font-medium">
          Foundation in progress
        </h2>
        <p className="mt-3 text-slate-300">
          Database connections, authorization and MCP tools are not available yet. This preview does
          not accept credentials or customer data.
        </p>
      </section>
    </main>
  );
}
