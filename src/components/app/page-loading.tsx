export default function PageLoading() {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-6" aria-busy="true">
      <div className="animate-pulse space-y-4">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-full bg-[#e8dcc3]" />
          <div className="space-y-2">
            <div className="h-4 w-32 rounded bg-[#e8dcc3]" />
            <div className="h-3 w-24 rounded bg-[#efe4cf]" />
          </div>
        </div>
        <div className="ledger-card space-y-3 rounded-3xl p-5">
          <div className="h-3 w-28 rounded bg-[#efe4cf]" />
          <div className="h-9 w-44 rounded bg-[#e8dcc3]" />
          <div className="h-3 w-36 rounded bg-[#efe4cf]" />
        </div>
        <div className="h-14 rounded-2xl bg-[#e8dcc3]" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-28 rounded-3xl bg-[#f3ead9]" />
          <div className="h-28 rounded-3xl bg-[#f3ead9]" />
        </div>
        <p className="text-center text-sm text-[#7a6a86]">Loading your shop…</p>
      </div>
    </main>
  );
}
