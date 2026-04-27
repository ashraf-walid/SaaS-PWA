// src/app/dashboard/sales/page.jsx

"use client";

import { useState, useEffect } from "react";
import { Link } from "@/i18n/navigation";
import Icons from "@/components/Icons";
import { getSales } from "@/app/core/services/sale.service";
import { getSaleReturns } from "@/app/core/services/saleReturn.service";
import { getAllUsers } from "@/app/utils/users";
import { useTranslations, useLocale } from "next-intl";
import ProtectedAction from "@/components/ProtectedAction";
import ProtectedRoute from "@/components/ProtectedRoute";

export default function SalesPage() {
  const t = useTranslations("Sales");
  const ct = useTranslations("Common");
  const locale = useLocale();
  const [records, setRecords] = useState([]);
  const [userMap, setUserMap] = useState({});
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [salesData, returnsData, usersData] = await Promise.all([
          getSales(),
          getSaleReturns(),
          getAllUsers(),
        ]);

        // Create user map for easy lookup
        const uMap = {};
        usersData.forEach((u) => {
          uMap[u.id] = u.name;
        });
        setUserMap(uMap);

        // Mark returns with a type flag
        const markedSales = salesData.map((s) => ({ ...s, type: "SALE" }));
        const markedReturns = returnsData.map((r) => ({
          ...r,
          type: "RETURN",
        }));

        // Merge and sort by creation date
        const combined = [...markedSales, ...markedReturns].sort(
          (a, b) => b.createdAt - a.createdAt,
        );
        setRecords(combined);
      } catch (error) {
        console.error("Fetch Sales Error:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  const filteredRecords = records.filter((record) => {
    const searchableNumber =
      record.type === "SALE" ? record.invoiceNumber : record.returnNumber;
    return (
      searchableNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      record.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (record.notes &&
        record.notes.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  });

  return (
    <ProtectedRoute resource="sales" action="view">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row items-center justify-between mb-10 gap-6">
          <div className="animate-fade-in w-full md:w-auto">
            <h1 className="text-4xl font-black text-foreground mb-2">
              {t("title")}
            </h1>
            <p className="text-muted-foreground">{t("description")}</p>
          </div>
          <div className="flex gap-4 w-full md:w-auto">
            <ProtectedAction resource="sales" action="return">
              <Link
                href="/dashboard/sales/return"
                className="flex-1 md:flex-none flex items-center justify-center gap-3 px-8 py-4 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white rounded-2xl font-black transition-all border border-red-500/20 active:scale-95 text-center"
              >
                <Icons.CornerUpLeft className="w-6 h-6" />
                {t("create_return")}
              </Link>
            </ProtectedAction>
            <ProtectedAction resource="sales" action="create">
              <Link
                href="/dashboard/sales/new"
                className="flex-1 md:flex-none flex items-center justify-center gap-3 px-8 py-4 bg-primary hover:bg-primary/90 text-white rounded-2xl font-black transition-all shadow-xl shadow-primary/20 scale-100 active:scale-95 text-center"
              >
                <Icons.Plus className="w-6 h-6" />
                {t("new_invoice")}
              </Link>
            </ProtectedAction>
          </div>
        </div>

        <div className="mb-8 relative group max-w-md">
          <Icons.Search className="absolute start-4 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors w-5 h-5" />
          <input
            type="text"
            placeholder={t("search_placeholder")}
            className="w-full bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-2xl py-4 ps-12 pe-4 text-foreground outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center py-24 gap-4">
            <Icons.RefreshCw className="w-12 h-12 animate-spin text-primary/50" />
            <span className="text-muted-foreground font-bold">
              {t("loading_records")}
            </span>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="content-card p-8 md:p-20 rounded-4xl text-center border-dashed border-2 animate-fade-in">
            <div className="w-24 h-24 bg-secondary/60 dark:bg-white/5 rounded-full flex items-center justify-center mx-auto mb-8 shadow-inner">
              <Icons.Receipt className="w-10 h-10 text-muted-foreground" />
            </div>
            <h3 className="text-2xl font-black text-foreground mb-3">
              {searchQuery ? ct("no_results") : t("no_sales")}
            </h3>
            <p className="text-muted-foreground mb-10 max-w-sm mx-auto font-medium leading-relaxed">
              {searchQuery ? ct("no_results") : t("start_selling_desc")}
            </p>
            {!searchQuery && (
              <ProtectedAction resource="sales" action="create">
                <Link
                  href="/dashboard/sales/new"
                  className="bg-primary/10 hover:bg-primary text-primary hover:text-white px-10 py-4 rounded-2xl font-black transition-all border border-primary/20 inline-block"
                >
                  {t("record_first_invoice")}
                </Link>
              </ProtectedAction>
            )}
          </div>
        ) : (
          <>
            {/* ── Mobile card list (small screens only) ── */}
            <div className="md:hidden space-y-3 animate-fade-in">
              {filteredRecords.map((record) => (
                <div
                  key={record.id}
                  className={`content-card rounded-2xl p-4 border border-border/50 dark:border-white/5 ${record.type === "RETURN" ? "bg-red-500/5" : ""}`}
                >
                  {/* Row 1 — number + status badge */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2 min-w-0">
                      {record.type === "SALE" ? (
                        <Link href={`/dashboard/sales/${record.id}`}>
                          <span className="font-mono text-sm font-black text-foreground">
                            {record.invoiceNumber}
                          </span>
                        </Link>
                      ) : (
                        <>
                          <Link href={`/dashboard/sales/return/${record.id}`}>
                            <span className="font-mono text-sm font-black text-red-500">
                              {record.returnNumber}
                            </span>
                          </Link>
                          <span className="px-2 py-0.5 bg-red-500/20 text-red-500 text-[9px] font-black uppercase rounded-full border border-red-500/30 shrink-0">
                            {t("return_badge")}
                          </span>
                        </>
                      )}
                    </div>
                    {record.type === "SALE" ? (
                      <span
                        className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest shrink-0 ${
                          record.status === "PAID"
                            ? "bg-green-500/10 text-green-400"
                            : record.status === "PARTIAL"
                              ? "bg-amber-500/10 text-amber-400"
                              : "bg-red-500/10 text-red-400"
                        }`}
                      >
                        {record.status === "PAID"
                          ? t("status_paid")
                          : record.status === "PARTIAL"
                            ? t("status_partial")
                            : t("status_open")}
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-red-500/10 text-red-400 shrink-0">
                        {t("return_status")}
                      </span>
                    )}
                  </div>

                  {/* Row 2 — customer + date */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${record.customerId === "CASH" ? "bg-green-500/10 text-green-500" : "bg-blue-500/10 text-blue-500"}`}
                      >
                        {record.customerId === "CASH" ? "C" : "R"}
                      </div>
                      {record.customerId !== "CASH" ? (
                        <Link
                          href={`/customers/${record.customerId}`}
                          className="text-foreground/90 font-bold text-sm hover:text-primary transition-colors truncate"
                        >
                          {record.customerName}
                        </Link>
                      ) : (
                        <span className="text-foreground/90 font-bold text-sm truncate">
                          {record.customerName}
                        </span>
                      )}
                    </div>
                    <span className="text-muted-foreground text-xs shrink-0">
                      {new Date(record.createdAt).toLocaleDateString(
                        locale === "ar" ? "ar-EG" : "en-US",
                        { day: "numeric", month: "short", year: "numeric" },
                      )}
                    </span>
                  </div>

                  {/* Row 3 — amounts + action buttons */}
                  <div className="flex items-end justify-between gap-2">
                    <div className="flex items-center gap-4">
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase font-bold mb-0.5">
                          {t("total")}
                        </p>
                        <p
                          className={`font-mono font-black text-sm ${record.type === "RETURN" ? "text-red-500" : "text-foreground"}`}
                        >
                          {record.type === "RETURN" && "-"}
                          {record.grandTotal.toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase font-bold mb-0.5">
                          {t("collection")}
                        </p>
                        <p className="font-mono text-sm text-muted-foreground">
                          {record.type === "SALE"
                            ? record.paidAmount.toLocaleString()
                            : record.refundedAmount.toLocaleString()}
                        </p>
                      </div>
                      {record.notes && (
                        <div className="flex items-center gap-1">
                          <Icons.MessageSquare className="w-3.5 h-3.5 text-muted-foreground/50 shrink-0" />
                          <span
                            className="text-muted-foreground text-xs line-clamp-1 max-w-24 font-medium italic"
                            title={record.notes}
                          >
                            {record.notes}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex gap-2 shrink-0">
                      {record.type === "SALE" ? (
                        <>
                          <ProtectedAction resource="sales" action="return">
                            <Link
                              href={`/dashboard/sales/return?saleId=${record.id}`}
                              className="w-9 h-9 rounded-xl bg-background dark:bg-white/5 hover:bg-red-500/20 text-muted-foreground hover:text-red-500 border border-border/50 dark:border-white/5 transition-all flex items-center justify-center"
                              title={t("create_return")}
                            >
                              <Icons.CornerUpLeft className="w-4 h-4" />
                            </Link>
                          </ProtectedAction>
                          <Link
                            href={`/dashboard/sales/${record.id}`}
                            className="w-9 h-9 rounded-xl bg-background dark:bg-white/5 hover:bg-primary/20 text-muted-foreground hover:text-primary border border-border/50 dark:border-white/5 transition-all flex items-center justify-center"
                            title={t("view_invoice")}
                          >
                            <Icons.Eye className="w-4 h-4" />
                          </Link>
                        </>
                      ) : (
                        <Link
                          href={`/dashboard/sales/return/${record.id}`}
                          className="w-9 h-9 rounded-xl bg-background dark:bg-white/5 hover:bg-red-500/20 text-muted-foreground hover:text-red-500 border border-border/50 dark:border-white/5 transition-all flex items-center justify-center"
                          title={t("view_return")}
                        >
                          <Icons.Eye className="w-4 h-4" />
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* ── Desktop table (medium screens and above) ── */}
            <div className="hidden md:block content-card rounded-4xl overflow-hidden shadow-2xl animate-fade-in overflow-x-auto">
              <table className="w-full text-start border-collapse min-w-200">
                <thead className="bg-background dark:bg-white/5 text-[10px] font-black uppercase text-muted-foreground tracking-[0.2em]">
                  <tr>
                    <th className="px-8 py-6 text-start">
                      {t("invoice_number")}
                    </th>
                    <th className="px-8 py-6 text-start">{t("date")}</th>
                    <th className="px-8 py-6 text-start">{t("customer")}</th>
                    <th className="px-8 py-6 text-start">{t("creator")}</th>
                    <th className="px-8 py-6 text-start">{t("notes")}</th>
                    <th className="px-8 py-6 text-center">{t("total")}</th>
                    <th className="px-8 py-6 text-center">{t("collection")}</th>
                    <th className="px-8 py-6 text-center">{t("status")}</th>
                    <th className="px-8 py-6"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30 dark:divide-white/5">
                  {filteredRecords.map((record) => (
                    <tr
                      key={record.id}
                      className={`group hover:bg-white/1 transition-colors ${record.type === "RETURN" ? "bg-red-500/5" : ""}`}
                    >
                      <td className="px-8 py-6">
                        {record.type === "SALE" ? (
                          <Link href={`/dashboard/sales/${record.id}`}>
                            <span className="font-mono text-sm font-black text-foreground group-hover:text-primary transition-colors">
                              {record.invoiceNumber}
                            </span>
                          </Link>
                        ) : (
                          <div className="flex items-center gap-2">
                            <Link href={`/dashboard/sales/return/${record.id}`}>
                              <span className="font-mono text-sm font-black text-red-500 hover:text-red-600 transition-colors cursor-pointer">
                                {record.returnNumber}
                              </span>
                            </Link>
                            <span className="px-2 py-0.5 bg-red-500/20 text-red-500 text-[9px] font-black uppercase rounded-full border border-red-500/30">
                              {t("return_badge")}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="px-8 py-6 text-muted-foreground font-medium text-sm">
                        {new Date(record.createdAt).toLocaleDateString(
                          locale === "ar" ? "ar-EG" : "en-US",
                          { day: "numeric", month: "short", year: "numeric" },
                        )}
                      </td>
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${record.customerId === "CASH" ? "bg-green-500/10 text-green-500" : "bg-blue-500/10 text-blue-500"}`}
                          >
                            {record.customerId === "CASH" ? "C" : "R"}
                          </div>
                          {record.customerId !== "CASH" ? (
                            <Link
                              href={`/customers/${record.customerId}`}
                              className="text-foreground/90 font-bold whitespace-nowrap hover:text-primary transition-colors"
                            >
                              {record.customerName}
                            </Link>
                          ) : (
                            <span className="text-foreground/90 font-bold whitespace-nowrap">
                              {record.customerName}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-8 py-6 text-muted-foreground font-bold text-sm">
                        {userMap[record.userId] || "---"}
                      </td>
                      <td className="px-8 py-6">
                        {record.notes ? (
                          <div className="flex items-center gap-2 group/note relative">
                            <Icons.MessageSquare className="w-4 h-4 text-muted-foreground/50 shrink-0" />
                            <span
                              className="text-muted-foreground text-xs line-clamp-1 max-w-37.5 font-medium italic"
                              title={record.notes}
                            >
                              {record.notes}
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground/30 text-[10px]">
                            —
                          </span>
                        )}
                      </td>
                      <td
                        className={`px-8 py-6 text-center font-mono font-black ${record.type === "RETURN" ? "text-red-500" : "text-foreground"}`}
                      >
                        {record.type === "RETURN" && "-"}
                        {record.grandTotal.toLocaleString()}
                      </td>
                      <td className="px-8 py-6 text-center font-mono text-muted-foreground text-sm">
                        {record.type === "SALE"
                          ? record.paidAmount.toLocaleString()
                          : record.refundedAmount.toLocaleString()}
                      </td>
                      <td className="px-8 py-6 text-center">
                        {record.type === "SALE" ? (
                          <span
                            className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${
                              record.status === "PAID"
                                ? "bg-green-500/10 text-green-400"
                                : record.status === "PARTIAL"
                                  ? "bg-amber-500/10 text-amber-400"
                                  : "bg-red-500/10 text-red-400"
                            }`}
                          >
                            {record.status === "PAID"
                              ? t("status_paid")
                              : record.status === "PARTIAL"
                                ? t("status_partial")
                                : t("status_open")}
                          </span>
                        ) : (
                          <span className="px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest bg-red-500/10 text-red-400">
                            {t("return_status")}
                          </span>
                        )}
                      </td>
                      <td className="px-8 py-6 text-end">
                        <div className="flex justify-end gap-2">
                          {record.type === "SALE" ? (
                            <>
                              <ProtectedAction resource="sales" action="return">
                                <Link
                                  href={`/dashboard/sales/return?saleId=${record.id}`}
                                  className="w-10 h-10 rounded-xl bg-background dark:bg-white/5 hover:bg-red-500/20 text-muted-foreground hover:text-red-500 border border-border/50 dark:border-white/5 transition-all flex items-center justify-center"
                                  title={t("create_return")}
                                >
                                  <Icons.CornerUpLeft className="w-5 h-5" />
                                </Link>
                              </ProtectedAction>
                              <Link
                                href={`/dashboard/sales/${record.id}`}
                                className="w-10 h-10 rounded-xl bg-background dark:bg-white/5 hover:bg-primary/20 text-muted-foreground hover:text-primary border border-border/50 dark:border-white/5 transition-all flex items-center justify-center"
                                title={t("view_invoice")}
                              >
                                <Icons.Eye className="w-5 h-5" />
                              </Link>
                            </>
                          ) : (
                            <Link
                              href={`/dashboard/sales/return/${record.id}`}
                              className="w-10 h-10 rounded-xl bg-background dark:bg-white/5 hover:bg-red-500/20 text-muted-foreground hover:text-red-500 border border-border/50 dark:border-white/5 transition-all flex items-center justify-center"
                              title={t("view_return")}
                            >
                              <Icons.Eye className="w-5 h-5" />
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </ProtectedRoute>
  );
}
