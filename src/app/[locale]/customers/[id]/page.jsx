"use client";

import { useState, useEffect, use, Fragment } from "react";
import { useRouter, Link } from "@/i18n/navigation";
import Icons from "@/components/Icons";
import DashboardLayout from "@/app/components/DashboardLayout";
import { getCustomerById } from "@/app/core/services/customer.service";
import { getSales } from "@/app/core/services/sale.service";
import { getSaleReturns } from "@/app/core/services/saleReturn.service";
import { getCustomerPaymentsByCustomerId } from "@/app/core/services/customerPayment.service";
import { useTranslations, useLocale } from "next-intl";
import { getRealIdFromUrl, ID_PATTERNS } from "@/app/utils/offlineId";
import { getConfig } from "@/app/utils/db";

export default function CustomerTransactionsPage({ params }) {
  const t = useTranslations("CustomerDetails");
  const locale = useLocale();
  const isRTL = locale === "ar";
  const paramsValues = use(params);
  const customerId = getRealIdFromUrl(paramsValues, ID_PATTERNS.customers);
  const router = useRouter();
  const [customer, setCustomer] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedItemId, setExpandedItemId] = useState(null);
  const [businessInfo, setBusinessInfo] = useState(null);
  const [stats, setStats] = useState({
    totalSales: 0,
    grossSales: 0,
    totalReturns: 0,
    totalPaid: 0,
    totalRefunded: 0,
    totalRemaining: 0,
  });

  useEffect(() => {
    const loadData = async () => {
      if (!customerId || customerId === "OFFLINE_CACHE") {
        return;
      }
      setLoading(true);
      try {
        const [custData, allSales, allReturns, allPayments, config] =
          await Promise.all([
            getCustomerById(customerId),
            getSales(),
            getSaleReturns(),
            getCustomerPaymentsByCustomerId(customerId),
            getConfig(),
          ]);

        if (!custData) {
          router.replace("/customers");
          return;
        }

        setCustomer(custData);

        // Filter sales and returns for this customer
        const customerSales = allSales.filter(
          (sale) => sale.customerId === customerId,
        );
        const customerReturns = (allReturns || []).filter(
          (ret) => ret.customerId === customerId,
        );

        // Calculate stats
        const grossSales = customerSales.reduce(
          (sum, s) => sum + (s.grandTotal || 0),
          0,
        );
        const totalReturns = customerReturns.reduce(
          (sum, r) => sum + (r.grandTotal || 0),
          0,
        );
        const totalSales = grossSales - totalReturns;

        const paidOnInvoices = customerSales.reduce(
          (sum, s) => sum + (s.paidAmount || 0),
          0,
        );
        const refundedOnReturns = customerReturns.reduce(
          (sum, r) => sum + (r.refundedAmount || 0),
          0,
        );
        const directCollectionsTotal = allPayments.reduce(
          (sum, p) => sum + (parseFloat(p.amount) || 0),
          0,
        );

        const totalPaid =
          paidOnInvoices - refundedOnReturns + directCollectionsTotal;

        const opening =
          custData.balanceType === "CREDIT"
            ? -(custData.openingBalance || 0)
            : custData.openingBalance || 0;
        const totalRemaining = opening + totalSales - totalPaid;

        // Create Unified History
        const unifiedHistory = [
          ...(custData.openingBalance > 0
            ? [
                {
                  id: "opening-balance",
                  type: "OPENING",
                  date: custData.createdAt,
                  amount: Math.abs(opening),
                  paid: 0,
                  remaining: Math.abs(opening),
                  reference: t("type_opening"),
                  status: "INITIAL",
                  raw: {},
                },
              ]
            : []),
          ...customerSales.map((s) => ({
            id: s.id,
            type: "SALE",
            date: s.invoiceDate || s.createdAt,
            amount: s.grandTotal,
            paid: s.paidAmount,
            remaining: s.remainingAmount,
            reference: `#${s.invoiceNumber}`,
            status: s.status,
            raw: s,
          })),
          ...customerReturns.map((r) => ({
            id: r.id,
            type: "RETURN",
            date: r.returnDate || r.createdAt,
            amount: -r.grandTotal,
            paid: -r.refundedAmount,
            remaining: 0,
            reference: `#${r.returnNumber}`,
            status: "RETURNED",
            raw: r,
          })),
          ...allPayments.map((p) => ({
            id: p.id,
            type: "COLLECTION",
            date: p.paymentDate || p.createdAt,
            amount: p.amount,
            paid: p.amount,
            remaining: 0,
            reference:
              p.paymentMethod === "BANK_TRANSFER"
                ? t("ref_bank")
                : p.paymentMethod === "CHECK"
                  ? t("ref_check")
                  : t("ref_cash"),
            status: "COMPLETED",
            raw: p,
          })),
        ].sort((a, b) => new Date(b.date) - new Date(a.date));

        setHistory(unifiedHistory);

        setStats({
          totalSales, // Net
          grossSales,
          totalReturns,
          totalPaid,
          totalRefunded: refundedOnReturns,
          totalRemaining: Math.abs(totalRemaining) < 0.01 ? 0 : totalRemaining,
        });
        setBusinessInfo(config?.businessData);
      } catch (err) {
        console.error("Load Error:", err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [customerId, router, t]);

  if (loading || customerId === "OFFLINE_CACHE") {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px] flex-col gap-4">
          <Icons.RefreshCw className="w-10 h-10 text-primary animate-spin" />
          <p className="text-muted-foreground">
            System is resolving offline data...
          </p>
        </div>
      </DashboardLayout>
    );
  }

  if (!customer) {
    return (
      <DashboardLayout>
        <div className="p-8 text-center space-y-4">
          <p className="text-red-500 font-bold">{t("not_found")}</p>
          <button
            onClick={() => router.back()}
            className="text-primary hover:underline"
          >
            {t("back")}
          </button>
        </div>
      </DashboardLayout>
    );
  }

  const netBalance = stats.totalRemaining;
  const balanceDisplay =
    Math.abs(netBalance) < 0.01
      ? {
          text: "0.00 EGP",
          color: "text-gray-400",
          label: t("balance_status.settled"),
        }
      : netBalance > 0
        ? {
            text: `${Math.abs(netBalance).toLocaleString()} EGP`,
            color: "text-red-400",
            label: t("balance_status.debit"),
          }
        : {
            text: `${Math.abs(netBalance).toLocaleString()} EGP`,
            color: "text-green-400",
            label: t("balance_status.credit"),
          };

  const toggleItem = (id) => {
    setExpandedItemId((prev) => (prev === id ? null : id));
  };

  return (
    <DashboardLayout>
      <div className="space-y-6" dir={isRTL ? "rtl" : "ltr"}>
        {/* Print-Only Professional Header */}
        <div className="hidden print:block mb-8 border-b-2 border-black pb-6 pt-4">
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <div className="flex items-center gap-2 mb-2">
                <Icons.Receipt className="w-8 h-8 text-black" />
                <h1 className="text-3xl font-black text-black tracking-tight">
                  {businessInfo?.businessName || t("title")}
                </h1>
              </div>
              <p className="text-lg font-bold text-gray-800">
                {isRTL ? "كشف حساب عميل" : "Customer Account Statement"}
              </p>
              <p className="text-sm font-mono text-gray-600">
                {isRTL ? "تاريخ الكشف:" : "Date:"}{" "}
                {new Date().toLocaleDateString(
                  locale === "ar" ? "ar-EG" : "en-US",
                  { year: "numeric", month: "long", day: "numeric" },
                )}
              </p>
            </div>
            <div
              className={`text-${isRTL ? "left" : "right"} border p-4 rounded-xl border-black/20 bg-gray-50 min-w-62.5`}
            >
              <p className="text-xs text-gray-500 uppercase tracking-widest font-bold mb-1">
                {isRTL ? "بيانات العميل" : "Customer Details"}
              </p>
              <p className="text-xl font-black text-black mb-1">
                {customer.name}
              </p>
              {customer.phone && (
                <p className="text-sm font-mono text-gray-700 flex items-center justify-end gap-2">
                  <Icons.Phone className="w-3 h-3" /> {customer.phone}
                </p>
              )}
              <p className="text-sm text-gray-600 mt-1">
                {customer.address || t("address_none")}
              </p>
            </div>
          </div>
        </div>

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.back()}
              className="w-10 h-10 bg-white/5 hover:bg-white/10 rounded-xl flex items-center justify-center text-gray-400 transition-colors no-print"
            >
              {isRTL ? (
                <Icons.ArrowRight className="w-6 h-6" />
              ) : (
                <Icons.ArrowLeft className="w-6 h-6" />
              )}
            </button>
            <div>
              <h1 className="text-3xl font-bold text-white print:text-black">
                {customer.name}
              </h1>
              <p className="text-sm text-gray-400 print:text-gray-600">
                {t("subtitle")}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 no-print">
            <button
              onClick={() => window.print()}
              className="px-6 py-3 bg-white/5 hover:bg-white/10 text-white rounded-lg font-bold transition-all border border-white/10 flex items-center gap-2"
            >
              <Icons.Printer className="w-5 h-5" />
              {isRTL ? "طباعة / PDF" : "Print / PDF"}
            </button>
            <Link href={`/dashboard/sales/new?customerId=${customerId}`}>
              <button className="px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-lg font-bold transition-all shadow-lg shadow-primary/25 flex items-center gap-2">
                <Icons.Plus className="w-5 h-5" />
                {t("new_invoice")}
              </button>
            </Link>
          </div>
        </div>

        {/* Print-Only Financial Summary */}
        <div className="hidden print:grid grid-cols-2 gap-6 mb-8 mt-4">
          <div className="border border-black p-5 rounded-xl">
            <h3 className="text-sm font-bold text-gray-600 uppercase tracking-widest mb-4 border-b border-gray-300 pb-2">
              {isRTL ? "ملخص الحركات" : "Transactions Summary"}
            </h3>
            <div className="space-y-3">
              <div className="flex justify-between text-sm font-bold text-gray-800">
                <span>{t("stats.total_sales")}</span>
                <span className="font-mono">
                  {stats.totalSales.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold text-gray-800">
                <span>{t("stats.total_paid")}</span>
                <span className="font-mono">
                  {stats.totalPaid.toLocaleString()}
                </span>
              </div>
              {stats.totalReturns > 0 && (
                <div className="flex justify-between text-sm text-gray-600">
                  <span>{t("stats.total_returns")}</span>
                  <span className="font-mono">
                    {stats.totalReturns.toLocaleString()}
                  </span>
                </div>
              )}
            </div>
          </div>
          <div className="border border-black p-5 rounded-xl bg-gray-50 flex flex-col justify-center items-center text-center">
            <h3 className="text-xs font-bold text-gray-600 uppercase tracking-widest mb-3 border-b border-gray-300 pb-2 w-full">
              {t("current_balance")}
            </h3>
            <div className="text-3xl font-black font-mono mt-2 text-black">
              {balanceDisplay.text}
            </div>
            <span className="text-sm font-bold mt-2 px-4 py-1 border border-black rounded-full">
              {balanceDisplay.label}
            </span>
          </div>
        </div>

        {/* Customer Info Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 no-print">
          {/* Basic Info */}
          <div className="glass-panel p-6 rounded-2xl border border-white/10 space-y-4">
            <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest">
              {t("contact_info")}
            </h3>
            <div className="space-y-3">
              <div className="flex items-center gap-3 text-gray-200">
                <Icons.Phone className="w-5 h-5 text-primary" />
                <span className="font-mono">{customer.phone || "---"}</span>
              </div>
              {customer.email && (
                <div className="flex items-center gap-3 text-gray-200">
                  <Icons.Email className="w-5 h-5 text-primary" />
                  <span className="font-mono">{customer.email}</span>
                </div>
              )}
              <div className="flex items-center gap-3 text-gray-200">
                <Icons.MapPin className="w-5 h-5 text-primary" />
                <span className="text-sm">
                  {customer.address || t("address_none")}
                </span>
              </div>
            </div>
          </div>

          {/* Balance Status */}
          <div className="glass-panel p-6 rounded-2xl border border-white/10 flex flex-col justify-center items-center text-center space-y-2">
            <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest">
              {t("current_balance")}
            </h3>
            <div
              className={`text-3xl font-black font-mono ${balanceDisplay.color}`}
            >
              {balanceDisplay.text}
            </div>
            <span className="text-xs text-gray-500 font-bold px-3 py-1 bg-white/5 rounded-full">
              {balanceDisplay.label}
            </span>
          </div>

          {/* Stats Summary */}
          <div className="glass-panel p-6 rounded-2xl border border-white/10 space-y-3">
            <div className="flex justify-between items-center text-sm">
              <span className="text-gray-400">{t("stats.total_sales")}</span>
              <span className="text-white font-bold font-mono">
                {stats.totalSales.toLocaleString()}
              </span>
            </div>
            {stats.totalReturns > 0 && (
              <div className="flex justify-between items-center text-xs text-red-400/80">
                <span>{t("stats.total_returns")}</span>
                <span className="font-mono">
                  -{stats.totalReturns.toLocaleString()}
                </span>
              </div>
            )}
            <div className="flex justify-between items-center text-sm">
              <span className="text-gray-400">{t("stats.total_paid")}</span>
              <span className="text-green-400 font-bold font-mono">
                {stats.totalPaid.toLocaleString()}
              </span>
            </div>
            {stats.totalRefunded > 0 && (
              <div className="flex justify-between items-center text-xs text-amber-400/80">
                <span>{t("stats.total_refunded")}</span>
                <span className="font-mono">
                  -{stats.totalRefunded.toLocaleString()}
                </span>
              </div>
            )}
            <div className="flex justify-between items-center text-sm border-t border-white/5 pt-2">
              <span className="text-gray-400">
                {t("stats.total_remaining")}
              </span>
              <span
                className={`font-bold font-mono ${stats.totalRemaining > 0 ? "text-red-400" : stats.totalRemaining < 0 ? "text-green-400" : "text-gray-400"}`}
              >
                {Math.abs(stats.totalRemaining).toLocaleString()}
                <span className="text-[10px] mx-1 opacity-70">
                  {stats.totalRemaining > 0
                    ? t("balance_status.debit")
                    : stats.totalRemaining < 0
                      ? t("balance_status.credit")
                      : ""}
                </span>
              </span>
            </div>
          </div>
        </div>

        {/* Transactions History */}
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-white print:text-black flex items-center gap-2 mb-4 print:mb-2">
            <Icons.Receipt className="w-6 h-6 text-primary print:text-black" />
            {isRTL ? "كشف الحركات التفصيلي" : "Detailed Transactions"}
          </h2>

          {/* Mobile transaction cards — small screens only */}
          <div className="md:hidden space-y-2">
            {history.length === 0 ? (
              <div className="p-12 text-center text-gray-500">
                {t("no_transactions")}
              </div>
            ) : (
              history.map((item) => {
                const isExpanded = expandedItemId === item.id;
                const isSale = item.type === "SALE";
                const isReturn = item.type === "RETURN";
                const isCollection = item.type === "COLLECTION";
                const isOpening = item.type === "OPENING";
                const rawData = item.raw;
                const hasItems =
                  (isSale || isReturn) &&
                  rawData.items &&
                  rawData.items.length > 0;
                const hasDiscount =
                  isSale && rawData.discount && rawData.discount > 0;
                const hasTax = isSale && rawData.tax && rawData.tax > 0;
                return (
                  <div
                    key={`mobile-${item.type}-${item.id}`}
                    className={`bg-white/5 border rounded-xl overflow-hidden ${isExpanded ? "border-primary/40" : "border-white/10"}`}
                  >
                    {/* Card header — tappable for sales/returns */}
                    <div
                      onClick={() =>
                        (isSale || isReturn) && toggleItem(item.id)
                      }
                      className={`p-4 ${isSale || isReturn ? "cursor-pointer hover:bg-white/5" : ""}`}
                    >
                      {/* Row 1: type icon + type label + amount + chevron */}
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center ${isSale ? "bg-blue-500/10 text-blue-400" : isReturn ? "bg-red-500/10 text-red-400" : isOpening ? "bg-amber-500/10 text-amber-400" : "bg-green-500/10 text-green-400"}`}
                          >
                            {isSale ? (
                              <Icons.Receipt className="w-4 h-4" />
                            ) : isReturn ? (
                              <Icons.CornerUpLeft className="w-4 h-4" />
                            ) : isOpening ? (
                              <Icons.History className="w-4 h-4" />
                            ) : (
                              <Icons.Banknote className="w-4 h-4" />
                            )}
                          </div>
                          <span
                            className={`text-sm font-bold ${isSale ? "text-blue-100" : isReturn ? "text-red-100" : isOpening ? "text-amber-100" : "text-green-100"}`}
                          >
                            {isSale
                              ? t("type_sale")
                              : isReturn
                                ? t("type_return")
                                : isOpening
                                  ? t("type_opening")
                                  : t("type_collection")}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`font-mono font-bold text-sm ${isReturn ? "text-red-400" : "text-white"}`}
                          >
                            {item.amount.toLocaleString()}
                            <span className="text-[10px] text-gray-500 mx-1">
                              {isSale
                                ? t("amount_label.debit")
                                : isReturn
                                  ? t("amount_label.credit")
                                  : isOpening
                                    ? customer.balanceType === "CREDIT"
                                      ? t("amount_label.credit")
                                      : t("amount_label.debit")
                                    : t("amount_label.credit")}
                            </span>
                          </span>
                          {(isSale || isReturn) &&
                            (isRTL ? (
                              <Icons.ChevronLeft
                                className={`w-4 h-4 text-gray-500 transition-transform duration-200 ${isExpanded ? "-rotate-90 text-primary" : ""}`}
                              />
                            ) : (
                              <Icons.ChevronRight
                                className={`w-4 h-4 text-gray-500 transition-transform duration-200 ${isExpanded ? "rotate-90 text-primary" : ""}`}
                              />
                            ))}
                        </div>
                      </div>
                      {/* Row 2: reference + date + status */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          {isSale || isReturn ? (
                            <Link
                              href={
                                isSale
                                  ? `/dashboard/sales/${item.id}`
                                  : `/dashboard/sales/return/${item.id}`
                              }
                              className={`font-mono text-xs font-bold hover:underline ${isReturn ? "text-red-400" : "text-white"}`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              {item.reference}
                            </Link>
                          ) : (
                            <span className="font-mono text-xs text-gray-300">
                              {item.reference}
                            </span>
                          )}
                          <span className="text-xs text-gray-500 font-mono">
                            {new Date(item.date).toLocaleDateString(
                              locale === "ar" ? "ar-EG" : "en-US",
                            )}
                          </span>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9px] font-black tracking-widest uppercase ${isOpening ? "bg-purple-500/10 text-purple-400" : item.status === "PAID" || item.status === "COMPLETED" ? "bg-green-500/10 text-green-400" : item.status === "PARTIAL" ? "bg-amber-500/10 text-amber-400" : item.status === "RETURNED" ? "bg-red-500/10 text-red-400" : "bg-red-500/10 text-red-400"}`}
                        >
                          {isOpening
                            ? t("status.initial")
                            : item.status === "PAID"
                              ? t("status.completed")
                              : item.status === "COMPLETED"
                                ? t("status.success")
                                : item.status === "PARTIAL"
                                  ? t("status.partial")
                                  : item.status === "RETURNED"
                                    ? t("status.returned")
                                    : t("status.open")}
                        </span>
                      </div>
                    </div>
                    {/* Expanded detail */}
                    {isExpanded && (isSale || isReturn) && (
                      <div className="p-4 bg-gradient-to-br from-black/30 to-black/50 border-t border-primary/20">
                        {hasItems ? (
                          <div className="space-y-3">
                            <h4 className="font-bold text-gray-300 text-sm flex items-center gap-2">
                              <Icons.ShoppingCart className="w-4 h-4 text-primary" />
                              {t("expanded.items_title", {
                                count: rawData.items.length,
                              })}
                            </h4>
                            <div className="space-y-2">
                              {rawData.items.map((lineItem, idx) => (
                                <div
                                  key={idx}
                                  className="flex items-center justify-between gap-2 py-1.5 border-b border-white/5 last:border-0"
                                >
                                  <span className="text-white text-sm font-medium">
                                    {lineItem.name ||
                                      t("expanded.unknown_item")}
                                  </span>
                                  <div className="text-end shrink-0">
                                    <span className="text-gray-400 text-xs block">
                                      {lineItem.quantity || 0} ×{" "}
                                      {(
                                        lineItem.unitPrice || 0
                                      ).toLocaleString()}
                                    </span>
                                    <span className="font-mono text-primary font-bold text-sm">
                                      {(
                                        lineItem.quantity *
                                          lineItem.unitPrice || 0
                                      ).toLocaleString()}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                            <div className="bg-black/40 rounded-xl p-3 border border-white/5 space-y-1.5 text-sm">
                              {hasDiscount && (
                                <div className="flex justify-between text-amber-400/80">
                                  <span className="flex items-center gap-1">
                                    <Icons.Tag className="w-3 h-3" />{" "}
                                    {t("expanded.discount")}
                                  </span>
                                  <span className="font-mono">
                                    - {rawData.discount.toLocaleString()} EGP
                                  </span>
                                </div>
                              )}
                              {hasTax && (
                                <div className="flex justify-between text-blue-400/80">
                                  <span>{t("expanded.tax")}</span>
                                  <span className="font-mono">
                                    + {rawData.tax.toLocaleString()} EGP
                                  </span>
                                </div>
                              )}
                              <div className="flex justify-between pt-1.5 border-t border-white/10">
                                <span
                                  className={`font-bold ${isReturn ? "text-red-400" : "text-gray-300"}`}
                                >
                                  {t("expanded.grand_total")}
                                </span>
                                <span
                                  className={`font-mono font-bold ${isReturn ? "text-red-400" : "text-white"}`}
                                >
                                  {isReturn && "-"}
                                  {(
                                    rawData.grandTotal || 0
                                  ).toLocaleString()}{" "}
                                  EGP
                                </span>
                              </div>
                              <div className="flex justify-between text-green-400/80">
                                <span>
                                  {isReturn
                                    ? t("expanded.refunded")
                                    : t("expanded.paid")}
                                </span>
                                <span className="font-mono">
                                  {(isReturn
                                    ? rawData.refundedAmount
                                    : rawData.paidAmount || 0
                                  ).toLocaleString()}{" "}
                                  EGP
                                </span>
                              </div>
                              {isSale && rawData.remainingAmount > 0 && (
                                <div className="flex justify-between text-red-400/80">
                                  <span>{t("expanded.remaining")}</span>
                                  <span className="font-mono font-bold">
                                    {rawData.remainingAmount.toLocaleString()}{" "}
                                    EGP
                                  </span>
                                </div>
                              )}
                            </div>
                            {rawData.notes && (
                              <div className="bg-amber-500/5 border border-amber-500/20 rounded-lg p-3">
                                <div className="flex items-start gap-2">
                                  <Icons.FileText className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
                                  <div>
                                    <p className="text-xs text-amber-400/70 font-bold mb-1">
                                      {t("expanded.notes")}
                                    </p>
                                    <p className="text-sm text-gray-300">
                                      {rawData.notes}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            )}
                            <div className="flex justify-end">
                              <Link
                                href={
                                  isSale
                                    ? `/dashboard/sales/${rawData.id}`
                                    : `/dashboard/sales/return/${rawData.id}`
                                }
                                className="text-xs bg-primary/10 hover:bg-primary/20 px-4 py-2 rounded-lg text-primary transition-all flex items-center gap-2 border border-primary/30 font-bold"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <Icons.Eye className="w-3 h-3" />
                                {t("expanded.view_full")}
                              </Link>
                            </div>
                          </div>
                        ) : (
                          <div className="text-center py-6 text-gray-500">
                            <Icons.AlertTriangle className="w-6 h-6 mx-auto mb-2 opacity-50" />
                            <p className="text-sm">{t("expanded.no_items")}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="hidden md:block bg-white/5 border border-white/10 rounded-xl overflow-hidden shadow-xl print:border-black print:rounded-none print:shadow-none">
            <div className="overflow-x-auto">
              <table
                className={`w-full ${isRTL ? "text-right" : "text-left"} border-collapse`}
              >
                <thead className="bg-black/40 border-b border-white/10">
                  <tr>
                    <th className="px-6 py-4 text-sm font-bold text-gray-300">
                      {t("table.date")}
                    </th>
                    <th className="px-6 py-4 text-sm font-bold text-gray-300">
                      {t("table.type")}
                    </th>
                    <th className="px-6 py-4 text-sm font-bold text-gray-300">
                      {t("table.reference")}
                    </th>
                    <th className="px-6 py-4 text-center text-sm font-bold text-gray-300">
                      {t("table.amount")}
                    </th>
                    <th className="px-6 py-4 text-center text-sm font-bold text-gray-300">
                      {t("table.status")}
                    </th>
                    <th className="px-6 py-4 no-print"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {history.length === 0 ? (
                    <tr>
                      <td
                        colSpan="6"
                        className="px-6 py-20 text-center text-gray-500"
                      >
                        {t("no_transactions")}
                      </td>
                    </tr>
                  ) : (
                    history.map((item) => {
                      const isExpanded = expandedItemId === item.id;
                      const isSale = item.type === "SALE";
                      const isReturn = item.type === "RETURN";
                      const isCollection = item.type === "COLLECTION";
                      const isOpening = item.type === "OPENING";
                      const rawData = item.raw;
                      const hasItems =
                        (isSale || isReturn) &&
                        rawData.items &&
                        rawData.items.length > 0;
                      const hasDiscount =
                        isSale && rawData.discount && rawData.discount > 0;
                      const hasTax = isSale && rawData.tax && rawData.tax > 0;

                      return (
                        <Fragment key={`${item.type}-${item.id}`}>
                          <tr
                            onClick={() =>
                              (isSale || isReturn) && toggleItem(item.id)
                            }
                            className={`hover:bg-white/5 transition-all duration-200 ${isSale || isReturn ? "cursor-pointer" : ""} ${isRTL ? "border-r-4" : "border-l-4"} ${
                              isExpanded
                                ? "bg-white/5 border-primary shadow-lg"
                                : "border-transparent"
                            }`}
                          >
                            <td className="px-6 py-4 text-sm text-gray-400 font-mono">
                              {new Date(item.date).toLocaleDateString(
                                locale === "ar" ? "ar-EG" : "en-US",
                              )}
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-2">
                                <div
                                  className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                                    isSale
                                      ? "bg-blue-500/10 text-blue-400"
                                      : isReturn
                                        ? "bg-red-500/10 text-red-400"
                                        : isOpening
                                          ? "bg-amber-500/10 text-amber-400"
                                          : "bg-green-500/10 text-green-400"
                                  }`}
                                >
                                  {isSale ? (
                                    <Icons.Receipt className="w-4 h-4" />
                                  ) : isReturn ? (
                                    <Icons.CornerUpLeft className="w-4 h-4" />
                                  ) : isOpening ? (
                                    <Icons.History className="w-4 h-4" />
                                  ) : (
                                    <Icons.Banknote className="w-4 h-4" />
                                  )}
                                </div>
                                <span
                                  className={`text-sm font-bold ${
                                    isSale
                                      ? "text-blue-100"
                                      : isReturn
                                        ? "text-red-100"
                                        : isOpening
                                          ? "text-amber-100"
                                          : "text-green-100"
                                  }`}
                                >
                                  {isSale
                                    ? t("type_sale")
                                    : isReturn
                                      ? t("type_return")
                                      : isOpening
                                        ? t("type_opening")
                                        : t("type_collection")}
                                </span>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              {isSale || isReturn ? (
                                <Link
                                  href={
                                    isSale
                                      ? `/dashboard/sales/${item.id}`
                                      : `/dashboard/sales/return/${item.id}`
                                  }
                                  className={`font-mono text-sm font-bold hover:underline ${isReturn ? "text-red-400" : "text-white"}`}
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {item.reference}
                                </Link>
                              ) : (
                                <span className="font-mono text-sm text-gray-300">
                                  {item.reference}
                                </span>
                              )}
                            </td>
                            <td
                              className={`px-6 py-4 text-center font-mono font-bold ${isReturn ? "text-red-400" : "text-white"}`}
                            >
                              {item.amount.toLocaleString()}
                              <span className="text-[10px] text-gray-500 mx-1">
                                {isSale
                                  ? t("amount_label.debit")
                                  : isReturn
                                    ? t("amount_label.credit")
                                    : isOpening
                                      ? customer.balanceType === "CREDIT"
                                        ? t("amount_label.credit")
                                        : t("amount_label.debit")
                                      : t("amount_label.credit")}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-center">
                              <span
                                className={`px-3 py-1 rounded-full text-[10px] font-black tracking-widest uppercase ${
                                  isOpening
                                    ? "bg-purple-500/10 text-purple-400"
                                    : item.status === "PAID" ||
                                        item.status === "COMPLETED"
                                      ? "bg-green-500/10 text-green-400"
                                      : item.status === "PARTIAL"
                                        ? "bg-amber-500/10 text-amber-400"
                                        : item.status === "RETURNED"
                                          ? "bg-red-500/10 text-red-400"
                                          : "bg-red-500/10 text-red-400"
                                }`}
                              >
                                {isOpening
                                  ? t("status.initial")
                                  : item.status === "PAID"
                                    ? t("status.completed")
                                    : item.status === "COMPLETED"
                                      ? t("status.success")
                                      : item.status === "PARTIAL"
                                        ? t("status.partial")
                                        : item.status === "RETURNED"
                                          ? t("status.returned")
                                          : t("status.open")}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-left no-print">
                              {(isSale || isReturn) &&
                                (isRTL ? (
                                  <Icons.ChevronLeft
                                    className={`w-5 h-5 text-gray-500 transition-transform duration-200 ${isExpanded ? "-rotate-90 text-primary" : ""}`}
                                  />
                                ) : (
                                  <Icons.ChevronRight
                                    className={`w-5 h-5 text-gray-500 transition-transform duration-200 ${isExpanded ? "rotate-90 text-primary" : ""}`}
                                  />
                                ))}
                            </td>
                          </tr>

                          {/* Expanded Details Row (For Sales & Returns) */}
                          {isExpanded && (isSale || isReturn) && (
                            <tr className="bg-black/20">
                              <td colSpan="7" className="p-0 overflow-hidden">
                                <div
                                  className="animate-in slide-in-from-top-1 fade-in duration-500 ease-out"
                                  style={{
                                    animation:
                                      "expandHeight 0.4s ease-out, fadeIn 0.3s ease-out",
                                  }}
                                >
                                  <div className="p-6 bg-gradient-to-br from-black/30 to-black/50 border-t border-b border-primary/20 backdrop-blur-sm">
                                    {/* Items Table */}
                                    {hasItems ? (
                                      <div className="space-y-4">
                                        <h4
                                          className="font-bold text-gray-300 mb-3 flex items-center gap-2 text-base animate-in fade-in slide-in-from-left-2 duration-300"
                                          style={{ animationDelay: "50ms" }}
                                        >
                                          <Icons.ShoppingCart
                                            className="w-5 h-5 text-primary animate-in zoom-in duration-300"
                                            style={{ animationDelay: "100ms" }}
                                          />
                                          {t("expanded.items_title", {
                                            count: rawData.items.length,
                                          })}
                                        </h4>

                                        <div
                                          className="bg-black/40 rounded-xl overflow-hidden border border-white/5 shadow-xl animate-in fade-in zoom-in-95 duration-400"
                                          style={{ animationDelay: "100ms" }}
                                        >
                                          <table className="w-full">
                                            <thead className="bg-black/60 border-b border-white/10">
                                              <tr className="text-xs text-gray-400">
                                                <th
                                                  className={`px-4 py-3 ${isRTL ? "text-right" : "text-left"} font-bold`}
                                                >
                                                  {t("expanded.item_name")}
                                                </th>
                                                <th className="px-4 py-3 text-center font-bold">
                                                  {t("expanded.item_qty")}
                                                </th>
                                                <th className="px-4 py-3 text-center font-bold">
                                                  {t("expanded.item_price")}
                                                </th>
                                                <th
                                                  className={`px-4 py-3 ${isRTL ? "text-right" : "text-left"} font-bold`}
                                                >
                                                  {t("expanded.item_total")}
                                                </th>
                                              </tr>
                                            </thead>
                                            <tbody className="divide-y divide-white/5">
                                              {rawData.items.map(
                                                (item, idx) => (
                                                  <tr
                                                    key={idx}
                                                    className="hover:bg-white/5 transition-all duration-200 animate-in fade-in slide-in-from-right-1"
                                                    style={{
                                                      animationDelay: `${150 + idx * 50}ms`,
                                                    }}
                                                  >
                                                    <td
                                                      className={`px-4 py-3 text-white font-medium ${isRTL ? "text-right" : "text-left"}`}
                                                    >
                                                      {item.name ||
                                                        t(
                                                          "expanded.unknown_item",
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3 text-center">
                                                      <span className="font-mono text-gray-300 bg-white/5 px-2 py-1 rounded transition-colors hover:bg-white/10">
                                                        {item.quantity || 0}
                                                      </span>
                                                    </td>
                                                    <td className="px-4 py-3 text-center font-mono text-gray-300">
                                                      {(
                                                        item.unitPrice || 0
                                                      ).toLocaleString()}
                                                    </td>
                                                    <td
                                                      className={`px-4 py-3 ${isRTL ? "text-right" : "text-left"} font-mono text-primary font-bold`}
                                                    >
                                                      {(
                                                        item.quantity *
                                                          item.unitPrice || 0
                                                      ).toLocaleString()}
                                                    </td>
                                                  </tr>
                                                ),
                                              )}
                                            </tbody>
                                          </table>
                                        </div>

                                        {/* Financial Summary */}
                                        <div
                                          className="bg-black/40 rounded-xl p-4 border border-white/5 shadow-lg animate-in fade-in slide-in-from-bottom-2 duration-400"
                                          style={{
                                            animationDelay: `${200 + rawData.items.length * 50}ms`,
                                          }}
                                        >
                                          <div className="space-y-2 text-sm">
                                            <div className="flex justify-between items-center transition-all hover:translate-x-1 duration-200">
                                              <span className="text-gray-400">
                                                {t("expanded.subtotal")}
                                              </span>
                                              <span className="font-mono text-white">
                                                {(
                                                  rawData.subTotal ||
                                                  rawData.grandTotal ||
                                                  0
                                                ).toLocaleString()}{" "}
                                                EGP
                                              </span>
                                            </div>

                                            {hasDiscount && (
                                              <div className="flex justify-between items-center text-amber-400/80 transition-all hover:translate-x-1 duration-200">
                                                <span className="flex items-center gap-1">
                                                  <Icons.Tag className="w-3 h-3 animate-pulse" />{" "}
                                                  {t("expanded.discount")}
                                                </span>
                                                <span className="font-mono">
                                                  -{" "}
                                                  {rawData.discount.toLocaleString()}{" "}
                                                  EGP
                                                </span>
                                              </div>
                                            )}

                                            {hasTax && (
                                              <div className="flex justify-between items-center text-blue-400/80 transition-all hover:translate-x-1 duration-200">
                                                <span>{t("expanded.tax")}</span>
                                                <span className="font-mono">
                                                  +{" "}
                                                  {rawData.tax.toLocaleString()}{" "}
                                                  EGP
                                                </span>
                                              </div>
                                            )}

                                            <div className="flex justify-between items-center pt-2 border-t border-white/10 transition-all hover:translate-x-1 duration-200">
                                              <span
                                                className={`font-bold ${isReturn ? "text-red-400" : "text-gray-300"}`}
                                              >
                                                {t("expanded.grand_total")}
                                              </span>
                                              <span
                                                className={`font-mono font-bold text-lg ${isReturn ? "text-red-400" : "text-white"}`}
                                              >
                                                {isReturn && "-"}
                                                {(
                                                  rawData.grandTotal || 0
                                                ).toLocaleString()}{" "}
                                                EGP
                                              </span>
                                            </div>

                                            <div className="flex justify-between items-center text-green-400/80 transition-all hover:translate-x-1 duration-200">
                                              <span>
                                                {isReturn
                                                  ? t("expanded.refunded")
                                                  : t("expanded.paid")}
                                              </span>
                                              <span className="font-mono">
                                                {(isReturn
                                                  ? rawData.refundedAmount
                                                  : rawData.paidAmount || 0
                                                ).toLocaleString()}{" "}
                                                EGP
                                              </span>
                                            </div>

                                            {isSale &&
                                              rawData.remainingAmount > 0 && (
                                                <div className="flex justify-between items-center text-red-400/80 transition-all hover:translate-x-1 duration-200 animate-pulse">
                                                  <span>
                                                    {t("expanded.remaining")}
                                                  </span>
                                                  <span className="font-mono font-bold">
                                                    {rawData.remainingAmount.toLocaleString()}{" "}
                                                    EGP
                                                  </span>
                                                </div>
                                              )}
                                          </div>
                                        </div>

                                        {/* Notes Section */}
                                        {rawData.notes && (
                                          <div
                                            className="bg-amber-500/5 border border-amber-500/20 rounded-lg p-3 animate-in fade-in zoom-in-95 duration-400"
                                            style={{
                                              animationDelay: `${250 + rawData.items.length * 50}ms`,
                                            }}
                                          >
                                            <div className="flex items-start gap-2">
                                              <Icons.FileText
                                                className="w-4 h-4 text-amber-400 mt-0.5 shrink-0 animate-bounce"
                                                style={{
                                                  animationDuration: "2s",
                                                }}
                                              />
                                              <div>
                                                <p className="text-xs text-amber-400/70 font-bold mb-1">
                                                  {t("expanded.notes")}
                                                </p>
                                                <p className="text-sm text-gray-300">
                                                  {rawData.notes}
                                                </p>
                                              </div>
                                            </div>
                                          </div>
                                        )}

                                        {/* Actions */}
                                        <div
                                          className="flex justify-end gap-2 pt-2 animate-in fade-in slide-in-from-bottom-1 duration-400"
                                          style={{
                                            animationDelay: `${300 + rawData.items.length * 50}ms`,
                                          }}
                                        >
                                          <Link
                                            href={
                                              isSale
                                                ? `/dashboard/sales/${rawData.id}`
                                                : `/dashboard/sales/return/${rawData.id}`
                                            }
                                            className="text-xs bg-primary/10 hover:bg-primary/20 hover:scale-105 px-4 py-2 rounded-lg text-primary transition-all duration-200 flex items-center gap-2 border border-primary/30 font-bold shadow-lg hover:shadow-primary/20"
                                            onClick={(e) => e.stopPropagation()}
                                          >
                                            <Icons.Eye className="w-3 h-3" />
                                            {t("expanded.view_full")}
                                          </Link>
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="text-center py-8 text-gray-500 animate-in fade-in zoom-in duration-400">
                                        <Icons.AlertTriangle className="w-8 h-8 mx-auto mb-2 opacity-50 animate-pulse" />
                                        <p>{t("expanded.no_items")}</p>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Print Footer */}
        <div className="hidden print:flex justify-between items-center mt-12 pt-6 border-t-2 border-black text-sm font-bold text-gray-800">
          <p>
            {isRTL
              ? "توقيع العميل: ........................"
              : "Customer Signature: ........................"}
          </p>
          <p>
            {isRTL
              ? "توقيع المحاسب / الإدارة: ........................"
              : "Manager Signature: ........................"}
          </p>
        </div>
      </div>

      <style jsx global>{`
        @media print {
          .no-print {
            display: none !important;
          }
          body {
            background: white !important;
            padding: 0 !important;
          }
          .glass-panel {
            border: 1px solid #ddd !important;
            box-shadow: none !important;
            background: transparent !important;
          }
          .dashboard-layout-main {
            padding: 0 !important;
            margin: 0 !important;
            height: auto !important;
          }
          aside {
            display: none !important;
          }
          nav {
            display: none !important;
          }
          * {
            color: black !important;
          }
          .text-gray-400 {
            color: #666 !important;
          }
          table {
            page-break-inside: auto;
            background: white !important;
          }
          tr {
            page-break-inside: avoid;
            page-break-after: auto;
            border-bottom: 1px solid #eaeaea !important;
          }
          thead {
            display: table-header-group;
            background: transparent !important;
          }
          th {
            color: black !important;
            font-weight: bold !important;
            border-bottom: 2px solid black !important;
          }
          .bg-white\\/5 {
            background: transparent !important;
          }
          .text-green-400 {
            color: #16a34a !important;
          }
          .text-red-400 {
            color: #dc2626 !important;
          }
          .bg-green-500\\/10 {
            background: transparent !important;
            color: #16a34a !important;
            font-weight: bold;
            border: 1px solid #16a34a;
          }
          .bg-red-500\\/10 {
            background: transparent !important;
            color: #dc2626 !important;
            font-weight: bold;
            border: 1px solid #dc2626;
          }
          .bg-blue-500\\/10 {
            background: transparent !important;
            color: #2563eb !important;
            font-weight: bold;
            border: 1px solid #2563eb;
          }
          .bg-amber-500\\/10 {
            background: transparent !important;
            color: #d97706 !important;
            font-weight: bold;
            border: 1px solid #d97706;
          }
        }
      `}</style>
    </DashboardLayout>
  );
}
