import type { Metadata } from "next";

import { PageHeader } from "@/components/app/app-shell";
import { StatCard, StatusText } from "@/components/app/ui";
import { books, libraryStats } from "@/lib/deck-data";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Library" };
export const dynamic = "force-dynamic";

export default async function LibraryPage() {
  const viewer = await getViewer();

  return (
    <>
      <PageHeader title="Library" initials={viewer.initials} />

      <section className="mt-[29px] flex flex-wrap items-center gap-[19px]">
        <input
          type="search"
          placeholder="Search title, author or ISBN"
          aria-label="Search books"
          className="h-[51.2px] w-full max-w-[461px] rounded-[10px] border border-[#CBD5E1] bg-white px-[18px] text-[14.7px] text-ink placeholder:text-[#94A3B8]"
        />

        <button
          type="button"
          className="h-[46px] rounded-[12px] bg-teal px-[24px] text-[14.7px] font-bold text-white"
        >
          + Add book
        </button>
        <button
          type="button"
          className="h-[46px] rounded-[12px] border border-[#CBD5E1] bg-white px-[24px] text-[14.7px] font-bold text-ink"
        >
          Import CSV
        </button>
        <button
          type="button"
          className="h-[46px] rounded-[12px] bg-ink px-[20px] text-[14.7px] font-bold text-white"
        >
          Issue book
        </button>
      </section>

      <section className="mt-[31px] grid grid-cols-1 gap-[25.6px] sm:grid-cols-2 xl:grid-cols-4">
        {libraryStats.map((stat) => (
          <StatCard key={stat.label} value={stat.value} label={stat.label} />
        ))}
      </section>

      <section className="mt-[25.6px] overflow-hidden rounded-[16px] border border-[#94A3B8]/50 bg-white">
        <table className="w-full table-fixed border-collapse text-center text-[14.7px]">
          <colgroup>
            <col className="w-[31.6%]" />
            <col className="w-[19.4%]" />
            <col className="w-[21.2%]" />
            <col className="w-[13.9%]" />
            <col className="w-[13.9%]" />
          </colgroup>
          <thead>
            <tr className="bg-ink text-white">
              <th scope="col" className="px-[9px] py-[11px] font-bold">
                Title
              </th>
              <th scope="col" className="px-[9px] py-[11px] font-bold">
                Author
              </th>
              <th scope="col" className="px-[9px] py-[11px] font-bold">
                Category
              </th>
              <th scope="col" className="px-[9px] py-[11px] font-bold">
                Copies
              </th>
              <th scope="col" className="px-[9px] py-[11px] font-bold">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {books.map((book) => (
              <tr key={book.title} className="text-ink">
                <td className="px-[9px] py-[9px]">{book.title}</td>
                <td className="px-[9px] py-[9px]">{book.author}</td>
                <td className="px-[9px] py-[9px]">{book.category}</td>
                <td className="px-[9px] py-[9px]">{book.copies}</td>
                <td className="px-[9px] py-[9px]">
                  <StatusText status={book.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
