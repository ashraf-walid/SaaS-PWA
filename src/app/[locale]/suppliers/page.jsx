// src/app/[locale]/suppliers/page.jsx

"use client";

import { useState, useEffect } from "react";
import DashboardLayout from "@/app/components/DashboardLayout";
import Icons from "@/components/Icons";
import { Link, useRouter } from "@/i18n/navigation";
import {
  getSuppliers,
  toggleSupplierStatus,
} from "@/app/core/services/supplier.service";
import { useTranslations, useLocale } from "next-intl";
import { getPurchases } from "@/app/core/services/purchase.service";
import { getPurchaseReturns } from "@/app/core/services/purchaseReturn.service";
import { getSupplierPayments } from "@/app/core/services/supplierPayment.service";
import ProtectedRoute from "@/components/ProtectedRoute";

export default function SuppliersPage() {
  const t = useTranslations("Suppliers");
  const ct = useTranslations("Common");
  const locale = useLocale();
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterBalance, setFilterBalance] = useState("all");
  const [sortBy, setSortBy] = useState("name");
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [balancesBySupplier, setBalancesBySupplier] = useState({});
  const [balancesLoading, setBalancesLoading] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const data = await getSuppliers();
        setSuppliers(data);
      } catch (err) {
        console.error("Load Error:", err);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  useEffect(() => {
    const computeBalances = async () => {
      if (!suppliers || suppliers.length === 0) {
        setBalancesBySupplier({});
        return;
      }
      setBalancesLoading(true);
      try {
        const [allPurchases, allReturns, allPayments] = await Promise.all([
          getPurchases(),
          getPurchaseReturns(),
          getSupplierPayments(),
        ]);

        const grossPurchases = {};
        const paidOnPurchases = {};
        const totalReturns = {};
        const refundedOnReturns = {};
        const directPayments = {};

        for (const p of allPurchases) {
          if (!p.supplierId) continue;
          grossPurchases[p.supplierId] =
            (grossPurchases[p.supplierId] || 0) + (p.grandTotal || 0);
          paidOnPurchases[p.supplierId] =
            (paidOnPurchases[p.supplierId] || 0) + (p.paidAmount || 0);
        }
        for (const r of allReturns || []) {
          if (!r.supplierId) continue;
          totalReturns[r.supplierId] =
            (totalReturns[r.supplierId] || 0) + (r.grandTotal || 0);
          refundedOnReturns[r.supplierId] =
            (refundedOnReturns[r.supplierId] || 0) + (r.refundedAmount || 0);
        }
        for (const sp of allPayments || []) {
          if (!sp.supplierId) continue;
          directPayments[sp.supplierId] =
            (directPayments[sp.supplierId] || 0) + (parseFloat(sp.amount) || 0);
        }

        const map = {};
        for (const s of suppliers) {
          const g = grossPurchases[s.id] || 0;
          const tr = totalReturns[s.id] || 0;
          const total = g - tr;
          const pop = paidOnPurchases[s.id] || 0;
          const ror = refundedOnReturns[s.id] || 0;
          const dp = directPayments[s.id] || 0;
          const paid = pop - ror + dp;
          let remaining = total - paid;
          
          if (s.balanceType === 'CREDIT') {
              remaining += (parseFloat(s.openingBalance) || 0);
          } else if (s.balanceType === 'DEBIT') {
              remaining -= (parseFloat(s.openingBalance) || 0);
          }
          
          map[s.id] = Math.abs(remaining) < 0.01 ? 0 : remaining;
        }
        setBalancesBySupplier(map);
      } catch (err) {
        console.error("Supplier balance compute error:", err);
        setBalancesBySupplier({});
      } finally {
        setBalancesLoading(false);
      }
    };
    computeBalances();
  }, [suppliers]);

  const handleToggleStatus = async (id) => {
    const result = await toggleSupplierStatus(id);
    if (result.success) {
      setSuppliers((prev) => prev.map((s) => (s.id === id ? result.data : s)));
    }
  };

  const filteredSuppliers = suppliers
    .filter((s) => {
      const matchesSearch =
        s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (s.companyName &&
          s.companyName.toLowerCase().includes(searchQuery.toLowerCase()));

      let matchesStatus = true;
      if (filterStatus === "active") matchesStatus = s.isActive;
      if (filterStatus === "inactive") matchesStatus = !s.isActive;

      const net = balancesBySupplier[s.id];
      let matchesBalance = true;
      if (filterBalance === "debt") {
        matchesBalance =
          net !== undefined
            ? net < 0
            : s.balanceType === "DEBIT" && s.currentBalance > 0;
      }
      if (filterBalance === "credit") {
        matchesBalance =
          net !== undefined
            ? net > 0
            : s.balanceType === "CREDIT" && s.currentBalance > 0;
      }
      if (filterBalance === "zero") {
        matchesBalance = net !== undefined ? net === 0 : s.currentBalance === 0;
      }

      return matchesSearch && matchesStatus && matchesBalance;
    })
    .sort((a, b) => {
      if (sortBy === "name")
        return a.name.localeCompare(b.name, locale === "ar" ? "ar" : "en");
      return 0;
    });

  const getBalanceDisplay = (s) => {
    const net = balancesBySupplier[s.id];
    if (balancesLoading || net === undefined) {
      return {
        text: "—",
        color: "text-muted-foreground",
        label: t("loading"),
        rawType: "ZERO",
        rawAmount: 0,
      };
    }
    if (net === 0) {
      return {
        text: "0.00 EGP",
        color: "text-muted-foreground",
        label: t("settled_label"),
        rawType: "ZERO",
        rawAmount: 0,
      };
    }
    if (net > 0) {
      return {
        text: `${Math.abs(net).toLocaleString()} ${ct("currency_egp")}`,
        color: "text-red-400",
        label: t("credit_label"),
        rawType: "CREDIT",
        rawAmount: Math.abs(net),
      };
    }
    return {
      text: `${Math.abs(net).toLocaleString()} ${ct("currency_egp")}`,
      color: "text-green-400",
      label: t("debit_label"),
      rawType: "DEBIT",
      rawAmount: Math.abs(net),
    };
  };

  return (
    <ProtectedRoute resource="suppliers" action="view">
      <DashboardLayout>
        <div className="space-y-6" dir={locale === "ar" ? "rtl" : "ltr"}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-primary/20 rounded-xl flex items-center justify-center">
                <Icons.Factory className="text-primary w-6 h-6" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-foreground">
                  {t("title")}
                </h1>
                <p className="text-sm text-muted-foreground">
                  {t("total_suppliers")}:{" "}
                  <span className="text-primary font-bold">
                    {suppliers.length}
                  </span>
                </p>
              </div>
            </div>
            <Link href="/suppliers/add">
              <button className="px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-lg font-bold transition-all shadow-lg shadow-primary/25 flex items-center gap-2">
                <Icons.Plus className="w-5 h-5" />
                {t("add_new")}
              </button>
            </Link>
          </div>

          <div className="bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 p-5 rounded-xl grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="text-xs text-muted-foreground mb-2 block mx-1">
                {ct("search")}
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("search_placeholder")}
                  className={`w-full bg-background dark:bg-black/30 border border-border dark:border-white/10 rounded-lg px-4 py-2.5 ${locale === "ar" ? "pr-10" : "pl-10"} text-foreground placeholder-muted-foreground focus:border-primary/50 outline-none transition-all`}
                />
                <Icons.Search
                  className={`absolute ${locale === "ar" ? "left-3" : "right-3"} top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5`}
                />
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-2 block mx-1">
                {t("status_label")}
              </label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full bg-background dark:bg-black/30 border border-border dark:border-white/10 rounded-lg px-4 py-2.5 text-foreground outline-none"
              >
                <option value="all">{t("all_statuses")}</option>
                <option value="active">{t("active")}</option>
                <option value="inactive">{t("inactive")}</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-2 block mx-1">
                {t("balance_label")}
              </label>
              <select
                value={filterBalance}
                onChange={(e) => setFilterBalance(e.target.value)}
                className="w-full bg-background dark:bg-black/30 border border-border dark:border-white/10 rounded-lg px-4 py-2.5 text-foreground outline-none"
              >
                <option value="all">{t("all_balances")}</option>
                <option value="debt">{t("debt")}</option>
                <option value="credit">{t("credit")}</option>
                <option value="zero">{t("zero_balance")}</option>
              </select>
            </div>
          </div>

          {/* Mobile card list — small screens only */}
          <div className="md:hidden space-y-3">
            {loading ? (
              <div className="bg-secondary/20 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-xl p-12 flex flex-col items-center gap-4">
                <Icons.RefreshCw className="w-10 h-10 text-primary animate-spin" />
                <p className="text-muted-foreground">{t("loading")}</p>
              </div>
            ) : filteredSuppliers.length === 0 ? (
              <div className="bg-secondary/20 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-xl p-12 flex flex-col items-center gap-4">
                <Icons.Factory className="w-12 h-12 opacity-20" />
                <p className="text-muted-foreground">{t("no_suppliers")}</p>
              </div>
            ) : (
              filteredSuppliers.map((s) => {
                const balance = getBalanceDisplay(s);
                return (
                  <div
                    key={s.id}
                    className="bg-secondary/20 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-xl p-4"
                  >
                    {/* Row 1 — avatar + name + company + status badge */}
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <Link
                        href={`/suppliers/${s.id}`}
                        className="flex items-center gap-3 min-w-0"
                      >
                        <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center text-primary font-bold shrink-0">
                          {s.name.charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-foreground truncate">
                            {s.name}
                          </p>
                          <p className="text-xs text-blue-500 truncate">
                            {s.companyName || t("individual_label")}
                          </p>
                        </div>
                      </Link>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium shrink-0 ${s.isActive ? "bg-green-500/10 text-green-400" : "bg-gray-500/10 text-gray-400"}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${s.isActive ? "bg-green-400 animate-pulse" : "bg-gray-400"}`}
                        ></span>
                        {s.isActive ? t("active") : t("inactive")}
                      </span>
                    </div>

                    {/* Row 2 — contact */}
                    <div className="flex items-center gap-4 mb-3 text-sm">
                      <div className="flex items-center gap-1.5 text-foreground">
                        <Icons.Phone className="w-3.5 h-3.5 text-muted-foreground" />
                        {s.phone || "---"}
                      </div>
                      {s.email && (
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
                          <Icons.Email className="w-3 h-3 shrink-0" />
                          <span className="truncate max-w-32">{s.email}</span>
                        </div>
                      )}
                    </div>

                    {/* Row 3 — balance + action buttons */}
                    <div className="flex items-end justify-between gap-2">
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase font-bold mb-0.5">
                          {t("table.balance")}
                        </p>
                        <span
                          className={`font-mono font-bold text-sm ${balance.color}`}
                        >
                          {balance.text}
                        </span>
                        <span className="block text-[10px] text-muted-foreground uppercase font-bold">
                          {balance.label}
                        </span>
                      </div>
                      <div className="flex gap-1.5 shrink-0">
                        <Link
                          href={`/dashboard/suppliers/${s.id}/payment`}
                          className="p-2 hover:bg-green-500/10 text-green-400 rounded-lg transition-colors border border-transparent hover:border-green-500/20"
                          title={t("register_payment")}
                        >
                          <Icons.Banknote className="w-4 h-4" />
                        </Link>
                        <Link
                          href={`/suppliers/${s.id}`}
                          className="p-2 hover:bg-secondary text-foreground rounded-lg transition-colors border border-transparent hover:border-border"
                          title={t("account_statement")}
                        >
                          <Icons.Receipt className="w-4 h-4" />
                        </Link>
                        <button
                          onClick={() => router.push(`/suppliers/${s.id}/edit`)}
                          className="p-2 hover:bg-secondary text-foreground rounded-lg transition-colors border border-transparent hover:border-border"
                          title={t("edit")}
                        >
                          <Icons.Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleToggleStatus(s.id)}
                          className={`p-2 rounded-lg transition-colors border border-transparent hover:border-white/10 ${s.isActive ? "text-red-400 hover:bg-red-500/10" : "text-green-400 hover:bg-green-500/10"}`}
                          title={s.isActive ? t("deactivate") : t("activate")}
                        >
                          {s.isActive ? (
                            <Icons.EyeOff className="w-4 h-4" />
                          ) : (
                            <Icons.Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop table — medium screens and above */}
          <div className="hidden md:block bg-secondary/20 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-secondary/50 dark:bg-black/40 border-b border-border dark:border-white/10">
                  <tr>
                    <th
                      className={`px-6 py-4 ${locale === "ar" ? "text-right" : "text-left"} text-sm font-bold text-muted-foreground`}
                    >
                      {t("table.name")}
                    </th>
                    <th
                      className={`px-6 py-4 ${locale === "ar" ? "text-right" : "text-left"} text-sm font-bold text-muted-foreground`}
                    >
                      {t("table.contact")}
                    </th>
                    <th
                      className={`px-6 py-4 ${locale === "ar" ? "text-right" : "text-left"} text-sm font-bold text-muted-foreground`}
                    >
                      {t("table.balance")}
                    </th>
                    <th
                      className={`px-6 py-4 ${locale === "ar" ? "text-right" : "text-left"} text-sm font-bold text-muted-foreground`}
                    >
                      {t("table.status")}
                    </th>
                    <th className="px-6 py-4 text-center text-sm font-bold text-muted-foreground">
                      {t("table.actions")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30 dark:divide-white/5">
                  {loading ? (
                    <tr>
                      <td
                        colSpan="5"
                        className="px-6 py-20 text-center text-muted-foreground"
                      >
                        <Icons.RefreshCw className="w-10 h-10 text-primary animate-spin mx-auto" />
                        <p className="mt-4">{t("loading")}</p>
                      </td>
                    </tr>
                  ) : filteredSuppliers.length === 0 ? (
                    <tr>
                      <td
                        colSpan="5"
                        className="px-6 py-20 text-center text-muted-foreground"
                      >
                        <Icons.Factory className="w-12 h-12 mx-auto mb-4 opacity-20" />
                        {t("no_suppliers")}
                      </td>
                    </tr>
                  ) : (
                    filteredSuppliers.map((s) => {
                      const balance = getBalanceDisplay(s);
                      return (
                        <tr
                          key={s.id}
                          className="hover:bg-secondary/30 dark:hover:bg-white/5 transition-colors group"
                        >
                          <td className="px-6 py-4">
                            <Link
                              href={`/suppliers/${s.id}`}
                              className="flex items-center gap-3 group/link"
                            >
                              <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center text-primary font-bold group-hover/link:bg-primary/20 transition-colors">
                                {s.name.charAt(0)}
                              </div>
                              <div>
                                <p className="font-bold text-foreground group-hover/link:text-primary transition-colors underline-offset-4 decoration-primary/30 group-hover/link:underline">
                                  {s.name}
                                </p>
                                <p className="text-xs text-blue-500">
                                  {s.companyName || t("individual_label")}
                                </p>
                              </div>
                            </Link>
                          </td>
                          <td className="px-6 py-4 text-sm text-foreground">
                            <p className="flex items-center gap-2">
                              <Icons.Phone className="w-3 h-3 text-muted-foreground" />
                              {s.phone || "---"}
                            </p>
                            <p className="flex items-center gap-2 text-xs text-muted-foreground">
                              <Icons.Email className="w-3 h-3" />
                              {s.email || "---"}
                            </p>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex flex-col">
                              <span
                                className={`font-mono text-lg font-bold ${balance.color}`}
                              >
                                {balance.text}
                              </span>
                              <span className="text-[10px] text-muted-foreground uppercase font-bold">
                                {balance.label}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium ${s.isActive ? "bg-green-500/10 text-green-400" : "bg-gray-500/10 text-gray-400"}`}
                            >
                              <span
                                className={`w-2 h-2 rounded-full ${s.isActive ? "bg-green-400 animate-pulse" : "bg-gray-400"}`}
                              ></span>
                              {s.isActive ? t("active") : t("inactive")}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                              <Link
                                href={`/dashboard/suppliers/${s.id}/payment`}
                                className="p-2 hover:bg-green-500/10 text-green-400 rounded-lg transition-colors border border-transparent hover:border-green-500/20"
                                title={t("register_payment")}
                              >
                                <Icons.Banknote className="w-4 h-4" />
                              </Link>
                              <Link
                                href={`/suppliers/${s.id}`}
                                className="p-2 hover:bg-secondary text-foreground rounded-lg transition-colors border border-transparent hover:border-border"
                                title={t("account_statement")}
                              >
                                <Icons.Receipt className="w-4 h-4" />
                              </Link>
                              <button
                                onClick={() =>
                                  router.push(`/suppliers/${s.id}/edit`)
                                }
                                className="p-2 hover:bg-secondary text-foreground rounded-lg transition-colors border border-transparent hover:border-border"
                                title={t("edit")}
                              >
                                <Icons.Edit className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleToggleStatus(s.id)}
                                className={`p-2 rounded-lg ${s.isActive ? "text-red-400 hover:bg-red-500/10" : "text-green-400 hover:bg-green-500/10"}`}
                                title={
                                  s.isActive ? t("deactivate") : t("activate")
                                }
                              >
                                {s.isActive ? (
                                  <Icons.EyeOff className="w-4 h-4" />
                                ) : (
                                  <Icons.Eye className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Summary Section */}
          {!loading && suppliers.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-secondary/20 dark:bg-white/5 p-4 rounded-xl border border-border/10 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">
                    {t("summary.net_credit")}
                  </p>
                  <p className="text-xl font-bold text-red-600 dark:text-red-500">
                    {suppliers
                      .reduce((acc, s) => {
                        const net = balancesBySupplier[s.id];
                        if (net !== undefined) return net > 0 ? acc + net : acc;
                        const { rawType, rawAmount } = getBalanceDisplay(s);
                        return acc + (rawType === "CREDIT" ? rawAmount : 0);
                      }, 0)
                      .toLocaleString()}{" "}
                    {ct("currency_egp")}
                  </p>
                </div>
                <div className="w-10 h-10 bg-red-500/10 rounded-lg flex items-center justify-center text-red-500">
                  <Icons.TrendingDown className="w-5 h-5" />
                </div>
              </div>
              <div className="bg-secondary/20 dark:bg-white/5 p-4 rounded-xl border border-border/10 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">
                    {t("summary.net_debit")}
                  </p>
                  <p className="text-xl font-bold text-green-600 dark:text-green-400">
                    {suppliers
                      .reduce((acc, s) => {
                        const net = balancesBySupplier[s.id];
                        if (net !== undefined)
                          return net < 0 ? acc + Math.abs(net) : acc;
                        const { rawType, rawAmount } = getBalanceDisplay(s);
                        return acc + (rawType === "DEBIT" ? rawAmount : 0);
                      }, 0)
                      .toLocaleString()}{" "}
                    {ct("currency_egp")}
                  </p>
                </div>
                <div className="w-10 h-10 bg-green-500/10 rounded-lg flex items-center justify-center text-green-400">
                  <Icons.TrendingUp className="w-5 h-5" />
                </div>
              </div>
            </div>
          )}
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  );
}
