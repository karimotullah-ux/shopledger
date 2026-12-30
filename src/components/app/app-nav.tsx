import Link from "next/link";

const ITEMS = [
  { href: "/app", label: "Home" },
  { href: "/app/sell", label: "Sell" },
  { href: "/app/products", label: "Products" },
  { href: "/app/history", label: "History" },
  { href: "/app/settings", label: "Settings" },
] as const;

export function AppNav({ current }: { current: string }) {
  return (
    <nav
      aria-label="Shop sections"
      className="relative mt-6 grid grid-cols-5 gap-2"
    >
      {ITEMS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={current === item.href ? "page" : undefined}
          className={
            current === item.href
              ? "min-h-11 rounded-full bg-[#5a3a6e] px-2 py-2.5 text-center text-sm font-extrabold text-white"
              : "min-h-11 rounded-full border border-[#d8c9ae] bg-[#fbf5e9]/90 px-2 py-2.5 text-center text-sm font-extrabold text-[#46305a]"
          }
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
