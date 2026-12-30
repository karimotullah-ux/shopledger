import { BrandMark } from "@/components/auth/auth-shell";
import { signOut } from "@/lib/auth/actions";

export function AppHeader() {
  return (
    <header className="rise-in relative mb-8 mt-7 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <BrandMark />
        <span>
          <span className="font-ledger block text-[1.65rem] font-bold leading-none tracking-tight text-[#46305a]">
            ShopLedger
          </span>
          <span className="mt-1 block text-sm font-medium text-[#6f6076]">
            Your shop, beautifully recorded
          </span>
        </span>
      </div>
      <form action={signOut}>
        <button
          type="submit"
          className="min-h-11 rounded-full border border-[#d8c9ae] bg-[#fbf5e9]/90 px-4 py-2 text-sm font-extrabold text-[#46305a] shadow-sm transition hover:bg-[#fffaf0] focus:outline-none focus:ring-4 focus:ring-[#e8dcc3]"
        >
          Log out
        </button>
      </form>
    </header>
  );
}
