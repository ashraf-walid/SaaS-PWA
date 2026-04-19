// src/app/[locale]/customers/page.jsx

"use client";

import { useState, useEffect } from "react";
import DashboardLayout from "@/app/components/DashboardLayout";
import Icons from "@/components/Icons";
import { Link, useRouter } from "@/i18n/navigation";
import {
  getCustomers,
  toggleCustomerStatus,
} from "@/app/core/services/customer.service";
import { useTranslations, useLocale } from "next-intl";
import { getSales } from "@/app/core/services/sale.service";
import { getSaleReturns } from "@/app/core/services/saleReturn.service";
import { getCustomerPayments } from "@/app/core/services/customerPayment.service";
import ProtectedAction from "@/components/ProtectedAction";

export default function CustomersPage() {
  const t = useTranslations("Customers");
  const ct = useTranslations("Common");
  const locale = useLocale();
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("all"); // all, active, inactive
  const [filterBalance, setFilterBalance] = useState("all"); // all, debt, credit, zero
  const [filterPayment, setFilterPayment] = useState("all"); // all, no_payment_week
  const [sortBy, setSortBy] = useState("name"); // name, balance
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [balancesByCustomer, setBalancesByCustomer] = useState({});
  const [lastPaymentsByCustomer, setLastPaymentsByCustomer] = useState({});
  const [balancesLoading, setBalancesLoading] = useState(false);

  useEffect(() => {
    const loadCustomers = async () => {
      setLoading(true);
      try {
        const data = await getCustomers();
        setCustomers(data);
      } catch (err) {
        console.error("Load Error:", err);
      } finally {
        setLoading(false);
      }
    };

    loadCustomers();
  }, []);

  useEffect(() => {
    const computeBalances = async () => {
      if (!customers || customers.length === 0) {
        setBalancesByCustomer({});
        return;
      }
      setBalancesLoading(true);
      try {
        const [allSales, allReturns, allPayments] = await Promise.all([
          getSales(),
          getSaleReturns(),
          getCustomerPayments(),
        ]);

        const grossSales = {};
        const paidOnInvoices = {};
        const totalReturns = {};
        const refundedOnReturns = {};
        const directCollections = {};

        const lastPaymentData = {};
        const updateLastPayment = (customerId, amount, dateStr) => {
          const parsedAmount = parseFloat(amount || 0);
          if (!parsedAmount || parsedAmount <= 0 || !dateStr) return;

          const dateObj = new Date(dateStr);
          if (isNaN(dateObj.getTime())) return;

          const current = lastPaymentData[customerId];
          if (!current || dateObj > current.date) {
            lastPaymentData[customerId] = {
              date: dateObj,
              amount: parsedAmount,
            };
          }
        };

        for (const s of allSales) {
          if (!s.customerId) continue;
          grossSales[s.customerId] =
            (grossSales[s.customerId] || 0) + (s.grandTotal || 0);
          paidOnInvoices[s.customerId] =
            (paidOnInvoices[s.customerId] || 0) + (s.paidAmount || 0);
          if (s.paidAmount && s.paidAmount > 0) {
            updateLastPayment(
              s.customerId,
              s.paidAmount,
              s.createdAt || s.invoiceDate || s.date,
            );
          }
        }
        for (const r of allReturns || []) {
          if (!r.customerId) continue;
          totalReturns[r.customerId] =
            (totalReturns[r.customerId] || 0) + (r.grandTotal || 0);
          refundedOnReturns[r.customerId] =
            (refundedOnReturns[r.customerId] || 0) + (r.refundedAmount || 0);
        }
        for (const p of allPayments || []) {
          if (!p.customerId) continue;
          directCollections[p.customerId] =
            (directCollections[p.customerId] || 0) +
            (parseFloat(p.amount) || 0);
          if (p.amount && parseFloat(p.amount) > 0) {
            updateLastPayment(
              p.customerId,
              p.amount,
              p.paymentDate || p.createdAt || p.date,
            );
          }
        }

        const map = {};
        for (const c of customers) {
          const g = grossSales[c.id] || 0;
          const tr = totalReturns[c.id] || 0;
          const ts = g - tr;
          const poi = paidOnInvoices[c.id] || 0;
          const ror = refundedOnReturns[c.id] || 0;
          const dct = directCollections[c.id] || 0;
          const paid = poi - ror + dct;
          const opening =
            c.balanceType === "CREDIT"
              ? -(c.openingBalance || 0)
              : c.openingBalance || 0;
          const remaining = opening + ts - paid;
          map[c.id] = Math.abs(remaining) < 0.01 ? 0 : remaining;
        }
        setBalancesByCustomer(map);
        setLastPaymentsByCustomer(lastPaymentData);
      } catch (err) {
        console.error("Balance compute error:", err);
        setBalancesByCustomer({});
        setLastPaymentsByCustomer({});
      } finally {
        setBalancesLoading(false);
      }
    };
    computeBalances();
  }, [customers]);

  const handleToggleStatus = async (customerId) => {
    const result = await toggleCustomerStatus(customerId);

    if (!result.success) {
      console.error(result.errors);
      return;
    }

    // Refresh UI state
    setCustomers((prev) =>
      prev.map((c) => (c.id === customerId ? result.data : c)),
    );
  };

  // Filter and sort customers
  const filteredCustomers = customers
    .filter((c) => {
      // Search filter
      const matchesSearch =
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.phone && c.phone.includes(searchQuery));

      // Status filter
      let matchesStatus = true;
      if (filterStatus === "active") matchesStatus = c.isActive;
      if (filterStatus === "inactive") matchesStatus = !c.isActive;

      // Balance filter
      const net = balancesByCustomer[c.id];
      let matchesBalance = true;
      if (filterBalance === "debt") {
        matchesBalance =
          net !== undefined
            ? net > 0
            : c.balanceType === "DEBIT" && c.currentBalance > 0;
      }
      if (filterBalance === "credit") {
        matchesBalance =
          net !== undefined
            ? net < 0
            : c.balanceType === "CREDIT" && c.currentBalance > 0;
      }
      if (filterBalance === "zero") {
        matchesBalance = net !== undefined ? net === 0 : c.currentBalance === 0;
      }

      // Payment activity filter — customers with no payment in the last 7 days
      let matchesPayment = true;
      if (filterPayment === "no_payment_week") {
        const oneWeekAgo = new Date();
        oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
        const lastPmt = lastPaymentsByCustomer[c.id];
        matchesPayment = !lastPmt || lastPmt.date < oneWeekAgo;
      }

      return matchesSearch && matchesStatus && matchesBalance && matchesPayment;
    })
    .sort((a, b) => {
      if (sortBy === "name")
        return a.name.localeCompare(b.name, locale === "ar" ? "ar" : "en");
      if (sortBy === "balance") {
        const netA = balancesByCustomer[a.id];
        const netB = balancesByCustomer[b.id];
        const valA =
          netA !== undefined
            ? netA > 0
              ? -netA
              : Math.abs(netA)
            : a.balanceType === "DEBIT"
              ? -a.currentBalance
              : a.currentBalance;
        const valB =
          netB !== undefined
            ? netB > 0
              ? -netB
              : Math.abs(netB)
            : b.balanceType === "DEBIT"
              ? -b.currentBalance
              : b.currentBalance;
        return valB - valA;
      }
      if (sortBy === "last_payment") {
        const lpA = lastPaymentsByCustomer[a.id]?.date?.getTime() || 0;
        const lpB = lastPaymentsByCustomer[b.id]?.date?.getTime() || 0;
        return lpB - lpA;
      }
      return 0;
    });

  const getBalanceDisplay = (customer) => {
    const net = balancesByCustomer[customer.id];
    if (balancesLoading || net === undefined) {
      return { text: "—", color: "text-gray-400", label: t("loading") };
    }
    if (net === 0) {
      return {
        text: "0.00 EGP",
        color: "text-gray-400",
        label: t("settled_label"),
      };
    }
    if (net > 0) {
      return {
        text: `${Math.abs(net).toLocaleString()} EGP`,
        color: "text-red-400",
        label: t("debit_label"),
      };
    }
    return {
      text: `${Math.abs(net).toLocaleString()} EGP`,
      color: "text-green-400",
      label: t("credit_label"),
    };
  };

  return (
    <DashboardLayout>
      <div className="space-y-6" dir={locale === "ar" ? "rtl" : "ltr"}>
        {/* ① Top Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-primary/20 rounded-xl flex items-center justify-center">
              <Icons.User className="text-primary w-6 h-6" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-foreground">
                {t("title")}
              </h1>
              <p className="text-sm text-muted-foreground">
                {t("total_customers")}:{" "}
                <span className="text-primary font-bold">
                  {customers.length}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-col md:flex-row gap-3">
            <ProtectedAction resource="customers" action="create">
              <Link href="/customers/import">
                <button className="px-6 py-3 bg-secondary hover:bg-secondary/80 text-foreground border border-border rounded-lg font-bold transition-all flex items-center gap-2 w-full md:w-auto justify-center">
                  <Icons.Upload className="w-5 h-5" />
                  {t("import")}
                </button>
              </Link>
            </ProtectedAction>

            <ProtectedAction resource="customers" action="create">
              <Link href="/customers/add">
                <button className="px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-lg font-bold transition-all shadow-lg shadow-primary/25 flex items-center gap-2 w-full md:w-auto justify-center">
                  <Icons.Plus className="w-5 h-5" />
                  {t("add_new")}
                </button>
              </Link>
            </ProtectedAction>
          </div>
        </div>

        {/* ② Control Bar */}
        <div className="content-card p-5 rounded-xl">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            {/* Search */}
            <div className="md:col-span-2 lg:col-span-2">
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

            {/* Filter Status */}
            <div>
              <label className="text-xs text-muted-foreground mb-2 block mx-1">
                {t("status_label")}
              </label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full bg-background dark:bg-black/30 border border-border dark:border-white/10 rounded-lg px-4 py-2.5 text-foreground outline-none focus:border-primary/50"
              >
                <option value="all">{t("all_statuses")}</option>
                <option value="active">{t("active")}</option>
                <option value="inactive">{t("inactive")}</option>
              </select>
            </div>

            {/* Filter Balance */}
            <div>
              <label className="text-xs text-muted-foreground mb-2 block mx-1">
                {t("balance_label")}
              </label>
              <select
                value={filterBalance}
                onChange={(e) => setFilterBalance(e.target.value)}
                className="w-full bg-background dark:bg-black/30 border border-border dark:border-white/10 rounded-lg px-4 py-2.5 text-foreground outline-none focus:border-primary/50"
              >
                <option value="all">{t("all_balances")}</option>
                <option value="debt">{t("debt")}</option>
                <option value="credit">{t("credit")}</option>
                <option value="zero">{t("zero_balance")}</option>
              </select>
            </div>

            {/* Filter Payment Activity */}
            <div>
              <label className="text-xs text-muted-foreground mb-2 block mx-1">
                {t("payment_activity_label")}
              </label>
              <select
                value={filterPayment}
                onChange={(e) => setFilterPayment(e.target.value)}
                className="w-full bg-background dark:bg-black/30 border border-border dark:border-white/10 rounded-lg px-4 py-2.5 text-foreground outline-none focus:border-primary/50"
              >
                <option value="all">{t("all_payment_activity")}</option>
                <option value="no_payment_week">{t("no_payment_week")}</option>
              </select>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2">
            <span className="text-sm text-muted-foreground">
              {t("sort_by")}:
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setSortBy("name")}
                className={`px-3 py-1.5 rounded-lg text-sm transition-all ${sortBy === "name" ? "bg-primary/20 text-primary border border-primary/30" : "bg-background hover:bg-secondary text-muted-foreground hover:text-foreground border border-border"}`}
              >
                {t("name")}
              </button>
              <button
                onClick={() => setSortBy("balance")}
                className={`px-3 py-1.5 rounded-lg text-sm transition-all ${sortBy === "balance" ? "bg-primary/20 text-primary border border-primary/30" : "bg-background hover:bg-secondary text-muted-foreground hover:text-foreground border border-border"}`}
              >
                {t("balance")}
              </button>
              <button
                onClick={() => setSortBy("last_payment")}
                className={`px-3 py-1.5 rounded-lg text-sm transition-all ${sortBy === "last_payment" ? "bg-primary/20 text-primary border border-primary/30" : "bg-background hover:bg-secondary text-muted-foreground hover:text-foreground border border-border"}`}
              >
                {t("sort_last_payment")}
              </button>
            </div>
          </div>
        </div>

        {/* ③ Mobile card list — small screens only */}
        <div className="md:hidden space-y-3">
          {loading ? (
            <div className="content-card rounded-xl p-12 flex flex-col items-center gap-4">
              <Icons.RefreshCw className="w-10 h-10 text-primary animate-spin" />
              <p className="text-muted-foreground">{t("loading")}</p>
            </div>
          ) : filteredCustomers.length === 0 ? (
            <div className="content-card rounded-xl p-12 flex flex-col items-center gap-4">
              <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center">
                <Icons.User className="w-8 h-8 text-gray-600" />
              </div>
              <p className="text-gray-400 text-lg">{t("no_customers")}</p>
              <Link href="/customers/add">
                <button className="text-primary hover:underline font-bold">
                  {t("add_first_now")}
                </button>
              </Link>
            </div>
          ) : (
            filteredCustomers.map((customer) => {
              const balance = getBalanceDisplay(customer);
              const lastPayment = lastPaymentsByCustomer[customer.id];
              return (
                <div key={customer.id} className="content-card rounded-xl p-4">
                  {/* Row 1 — avatar + name + address + status badge */}
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <Link
                      href={`/customers/${customer.id}`}
                      className="flex items-center gap-3 min-w-0"
                    >
                      <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center shrink-0">
                        <span className="text-primary font-bold">
                          {customer.name.charAt(0)}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-foreground truncate">
                          {customer.name}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {customer.address || t("no_address")}
                        </p>
                      </div>
                    </Link>
                    {customer.isActive ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-green-500/10 text-green-400 rounded-lg text-xs font-medium shrink-0">
                        <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse"></span>
                        {t("active")}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-gray-500/10 text-gray-400 rounded-lg text-xs font-medium shrink-0">
                        <span className="w-1.5 h-1.5 bg-gray-400 rounded-full"></span>
                        {t("inactive")}
                      </span>
                    )}
                  </div>

                  {/* Row 2 — contact */}
                  <div className="flex items-center gap-4 mb-3 text-sm">
                    <div className="flex items-center gap-1.5 text-foreground">
                      <Icons.Phone className="w-3.5 h-3.5 text-muted-foreground" />
                      {customer.phone || "---"}
                    </div>
                    {customer.email && (
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
                        <Icons.Email className="w-3 h-3 shrink-0" />
                        <span className="truncate max-w-32">
                          {customer.email}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Row 3 — balance + last payment + actions */}
                  <div className="flex items-end justify-between gap-2">
                    <div className="flex items-start gap-4">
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
                      {lastPayment && (
                        <div>
                          <p className="text-[10px] text-muted-foreground uppercase font-bold mb-0.5">
                            {t("table.last_payment")}
                          </p>
                          <span className="font-bold text-foreground text-sm">
                            {lastPayment.amount.toLocaleString()}{" "}
                            {ct("currency_egp")}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {lastPayment.date.toLocaleDateString(
                              locale === "ar" ? "ar-EG" : "en-US",
                            )}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <Link
                        href={`/dashboard/customers/${customer.id}/payment`}
                        className="p-2 hover:bg-green-500/10 text-green-400 rounded-lg transition-colors border border-transparent hover:border-green-500/20"
                        title={t("register_payment")}
                      >
                        <Icons.Banknote className="w-4 h-4" />
                      </Link>
                      <Link
                        href={`/customers/${customer.id}`}
                        className="p-2 hover:bg-secondary text-foreground rounded-lg transition-colors border border-transparent hover:border-border"
                        title={t("transaction_history")}
                      >
                        <Icons.Receipt className="w-4 h-4" />
                      </Link>
                      <ProtectedAction resource="customers" action="edit">
                        <button
                          onClick={() =>
                            router.push(`/customers/${customer.id}/edit`)
                          }
                          className="p-2 hover:bg-secondary text-foreground rounded-lg transition-colors border border-transparent hover:border-border"
                          title={t("edit")}
                        >
                          <Icons.Edit className="w-4 h-4" />
                        </button>
                      </ProtectedAction>
                      <ProtectedAction resource="customers" action="delete">
                        <button
                          onClick={() => handleToggleStatus(customer.id)}
                          className={`p-2 rounded-lg transition-colors border border-transparent hover:border-white/10 ${customer.isActive ? "hover:bg-red-500/10 text-red-400" : "hover:bg-green-500/10 text-green-400"}`}
                          title={
                            customer.isActive ? t("deactivate") : t("activate")
                          }
                        >
                          {customer.isActive ? (
                            <Icons.EyeOff className="w-4 h-4" />
                          ) : (
                            <Icons.Eye className="w-4 h-4" />
                          )}
                        </button>
                      </ProtectedAction>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* ④ Customers Table — desktop (medium screens and above) */}
        <div className="hidden md:block content-card rounded-xl overflow-hidden shadow-sm">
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
                    {t("table.last_payment")}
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
                      colSpan="6"
                      className="px-6 py-20 text-center text-muted-foreground"
                    >
                      <div className="flex flex-col items-center gap-4">
                        <Icons.RefreshCw className="w-10 h-10 text-primary animate-spin" />
                        <p>{t("loading")}</p>
                      </div>
                    </td>
                  </tr>
                ) : filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-6 py-20 text-center">
                      <div className="flex flex-col items-center gap-4">
                        <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center">
                          <Icons.User className="w-8 h-8 text-gray-600" />
                        </div>
                        <p className="text-gray-400 text-lg">
                          {t("no_customers")}
                        </p>
                        <Link href="/customers/add">
                          <button className="text-primary hover:underline font-bold">
                            {t("add_first_now")}
                          </button>
                        </Link>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.map((customer) => {
                    const balance = getBalanceDisplay(customer);
                    const lastPayment = lastPaymentsByCustomer[customer.id];
                    return (
                      <tr
                        key={customer.id}
                        className="hover:bg-secondary/30 dark:hover:bg-white/5 transition-colors group"
                      >
                        <td className="px-6 py-4">
                          <Link
                            href={`/customers/${customer.id}`}
                            className="flex items-center gap-3 group/link"
                          >
                            <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center group-hover/link:bg-primary/20 transition-colors">
                              <span className="text-primary font-bold">
                                {customer.name.charAt(0)}
                              </span>
                            </div>
                            <div>
                              <p className="font-bold text-foreground group-hover/link:text-primary transition-colors underline-offset-4 decoration-primary/30 group-hover/link:underline">
                                {customer.name}
                              </p>
                              <p className="text-xs text-muted-foreground truncate max-w-50">
                                {customer.address || t("no_address")}
                              </p>
                            </div>
                          </Link>
                        </td>
                        <td className="px-6 py-4">
                          <div className="space-y-1">
                            <p className="text-foreground text-sm flex items-center gap-2">
                              <Icons.Phone className="w-3 h-3 text-muted-foreground" />
                              {customer.phone || "---"}
                            </p>
                            {customer.email && (
                              <p className="text-xs text-muted-foreground flex items-center gap-2">
                                <Icons.Email className="w-3 h-3 text-muted-foreground" />
                                {customer.email}
                              </p>
                            )}
                          </div>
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
                          {lastPayment ? (
                            <div className="flex flex-col">
                              <span className="font-bold text-foreground text-sm">
                                {lastPayment.amount.toLocaleString()}{" "}
                                {ct("currency_egp")}
                              </span>
                              <span className="text-xs text-muted-foreground block mt-1">
                                {lastPayment.date.toLocaleDateString(
                                  locale === "ar" ? "ar-EG" : "en-US",
                                )}
                              </span>
                            </div>
                          ) : (
                            <span className="text-sm text-muted-foreground">
                              {t("no_payment_yet")}
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          {customer.isActive ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-green-500/10 text-green-400 rounded-lg text-sm font-medium">
                              <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
                              {t("active")}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-500/10 text-gray-400 rounded-lg text-sm font-medium">
                              <span className="w-2 h-2 bg-gray-400 rounded-full"></span>
                              {t("inactive")}
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Link
                              href={`/dashboard/customers/${customer.id}/payment`}
                              className="p-2 hover:bg-green-500/10 text-green-400 rounded-lg transition-colors border border-transparent hover:border-green-500/20"
                              title={t("register_payment")}
                            >
                              <Icons.Banknote className="w-4 h-4" />
                            </Link>
                            <Link
                              href={`/customers/${customer.id}`}
                              className="p-2 hover:bg-secondary text-foreground rounded-lg transition-colors border border-transparent hover:border-border"
                              title={t("transaction_history")}
                            >
                              <Icons.Receipt className="w-4 h-4" />
                            </Link>
                            <ProtectedAction resource="customers" action="edit">
                              <button
                                onClick={() =>
                                  router.push(`/customers/${customer.id}/edit`)
                                }
                                className="p-2 hover:bg-secondary text-foreground rounded-lg transition-colors border border-transparent hover:border-border"
                                title={t("edit")}
                              >
                                <Icons.Edit className="w-4 h-4" />
                              </button>
                            </ProtectedAction>
                            <ProtectedAction
                              resource="customers"
                              action="delete"
                            >
                              <button
                                onClick={() => handleToggleStatus(customer.id)}
                                className={`p-2 rounded-lg transition-colors border border-transparent hover:border-white/10 ${customer.isActive ? "hover:bg-red-500/10 text-red-400" : "hover:bg-green-500/10 text-green-400"}`}
                                title={
                                  customer.isActive
                                    ? t("deactivate")
                                    : t("activate")
                                }
                              >
                                {customer.isActive ? (
                                  <Icons.EyeOff className="w-4 h-4" />
                                ) : (
                                  <Icons.Eye className="w-4 h-4" />
                                )}
                              </button>
                            </ProtectedAction>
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
        {!loading && customers.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="content-card p-4 rounded-xl flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground mb-1">
                  {t("summary.total_debt")}
                </p>
                <p className="text-xl font-bold text-red-600 dark:text-red-400">
                  {customers
                    .reduce((acc, c) => {
                      const net = balancesByCustomer[c.id];
                      if (net !== undefined) return net > 0 ? acc + net : acc;
                      return (
                        acc + (c.balanceType === "DEBIT" ? c.currentBalance : 0)
                      );
                    }, 0)
                    .toLocaleString()}{" "}
                  {ct("currency_egp")}
                </p>
              </div>
              <div className="w-10 h-10 bg-red-500/10 rounded-lg flex items-center justify-center text-red-400">
                <Icons.TrendingDown className="w-5 h-5" />
              </div>
            </div>
            <div className="content-card p-4 rounded-xl flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground mb-1">
                  {t("summary.total_credit")}
                </p>
                <p className="text-xl font-bold text-green-600 dark:text-green-400">
                  {customers
                    .reduce((acc, c) => {
                      const net = balancesByCustomer[c.id];
                      if (net !== undefined)
                        return net < 0 ? acc + Math.abs(net) : acc;
                      return (
                        acc +
                        (c.balanceType === "CREDIT" ? c.currentBalance : 0)
                      );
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
  );
}
