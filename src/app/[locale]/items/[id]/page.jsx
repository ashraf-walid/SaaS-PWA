"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "@/i18n/navigation";
import DashboardLayout from "@/app/components/DashboardLayout";
import Icons from "@/components/Icons";
import { getItemById } from "@/app/core/services/item.service";
import {
  getItemStock,
  getStockMovements,
} from "@/app/core/services/stock.service";
import { getLocations } from "@/app/core/services/location.service";
import {
  getItemPriceHistory,
  getItemPriceStats,
  compareItemPricesByLocation,
} from "@/app/core/services/priceHistory.service";
import { RECONCILIATION_REASONS } from "@/app/core/constants/reconciliationReasons";
import { useTranslations, useLocale } from "next-intl";
import { getRealIdFromUrl, ID_PATTERNS } from "@/app/utils/offlineId";
import { useUser } from "@/app/contexts/UserContext";
import ProtectedAction from "@/components/ProtectedAction";

export default function ItemDetailsPage({ params }) {
  const t = useTranslations("ItemDetails");
  const { can, isUserLoading, currentUser } = useUser();
  const router = useRouter();
  const locale = useLocale();

  const canViewCost = can("items", "view_cost");
  const isRTL = locale === "ar";
  const paramsValues = use(params);
  const id = getRealIdFromUrl(paramsValues, ID_PATTERNS.items);

  // State
  const [activeTab, setActiveTab] = useState("stock"); // 'stock' or 'pricing'
  const [item, setItem] = useState(null);
  const [stocks, setStocks] = useState([]);
  const [movements, setMovements] = useState([]);
  const [allLocations, setAllLocations] = useState([]);
  const [priceHistory, setPriceHistory] = useState([]);
  const [priceStats, setPriceStats] = useState(null);
  const [locationPrices, setLocationPrices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const loadItemData = async () => {
      if (!id || id === "OFFLINE_CACHE") {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const [
          itemData,
          stockData,
          moveData,
          locationsData,
          phData,
          statsData,
          locCompareData,
        ] = await Promise.all([
          getItemById(id),
          getItemStock(id),
          getStockMovements(id),
          getLocations(),
          getItemPriceHistory(id),
          getItemPriceStats(id),
          compareItemPricesByLocation(id),
        ]);

        if (!itemData) {
          console.error(`❌ Item not found in DB: ${id}`);
          setError(t("not_found"));
        } else {
          setItem(itemData);
          setStocks(stockData);
          setMovements(
            moveData.sort(
              (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
            ),
          );
          setAllLocations(locationsData);
          setPriceHistory(phData);
          setPriceStats(statsData);
          setLocationPrices(locCompareData);
        }
      } catch (err) {
        console.error("❌ Error loading item details:", err);
        setError(err.message || "Failed to load item data");
      } finally {
        setLoading(false);
      }
    };
    loadItemData();
  }, [id]);

  if (loading || id === "OFFLINE_CACHE") {
    return (
      <DashboardLayout>
        <div className="p-8 flex items-center justify-center min-h-100 flex-col gap-4">
          <Icons.RefreshCw className="w-10 h-10 text-primary animate-spin" />
          <div className="text-center">
            <p className="text-lg font-bold text-foreground">{t("loading")}</p>
            <p className="text-xs text-muted-foreground mt-1">
              System is resolving offline data...
            </p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (error || !item) {
    return (
      <DashboardLayout>
        <div className="p-8 space-y-4">
          <div className="bg-red-500/10 border border-red-500/20 p-6 rounded-2xl max-w-lg">
            <p className="text-red-500 font-bold text-xl mb-2">
              {error || t("not_found")}
            </p>
            <p className="text-sm text-muted-foreground font-mono">
              Reference: {id}
            </p>
          </div>
          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 text-primary hover:underline font-bold"
          >
            {isRTL ? (
              <Icons.ArrowRight className="w-4 h-4" />
            ) : (
              <Icons.ArrowLeft className="w-4 h-4" />
            )}
            {t("back_to_items")}
          </button>
        </div>
      </DashboardLayout>
    );
  }

  const getMovementTypeLabel = (type) => {
    const types = {
      SALE: t("ledger.types.SALE"),
      PURCHASE: t("ledger.types.PURCHASE"),
      TRANSFER: t("ledger.types.TRANSFER"),
      ADJUSTMENT: t("ledger.types.ADJUSTMENT"),
      RETURN: t("ledger.types.RETURN"),
      SALE_RETURN: t("ledger.types.SALE_RETURN"),
      PURCHASE_RETURN: t("ledger.types.PURCHASE_RETURN"),
      INITIAL: t("ledger.types.INITIAL"),
    };
    return types[type] || type;
  };

  const translateDescription = (description) => {
    if (!description) return "";

    // Check if description contains a reconciliation reason
    for (const reason of RECONCILIATION_REASONS) {
      if (description.includes(reason.value)) {
        const translatedReason =
          locale === "ar" ? reason.labelAr : reason.labelEn;
        return description.replace(reason.value, translatedReason);
      }
    }

    return description;
  };

  // Helper: determine if a movement is a debit (stock out)
  const isMovementDebit = (move) =>
    (["SALE", "PURCHASE_RETURN"].includes(move.type) && move.fromLocationId) ||
    (move.type === "TRANSFER" && move.fromLocationId) ||
    (move.type === "ADJUSTMENT" && move.fromLocationId);

  // Helper: badge classes for movement type
  const movementTypeBadgeClass = (type) => {
    if (type === "SALE")
      return "bg-red-500/10 text-red-500 border border-red-500/20";
    if (["PURCHASE", "SALE_RETURN", "INITIAL"].includes(type))
      return "bg-green-500/10 text-green-500 border border-green-500/20";
    if (type === "TRANSFER")
      return "bg-blue-500/10 text-blue-500 border border-blue-500/20";
    if (type === "PURCHASE_RETURN")
      return "bg-orange-500/10 text-orange-500 border border-orange-500/20";
    if (type === "ADJUSTMENT")
      return "bg-purple-500/10 text-purple-500 border border-purple-500/20";
    return "bg-muted text-muted-foreground font-bold border border-border/50";
  };

  return (
    <DashboardLayout>
      <div className="space-y-8" dir={isRTL ? "rtl" : "ltr"}>
        {/* Back Button */}
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors group"
        >
          {isRTL ? (
            <Icons.ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          ) : (
            <Icons.ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
          )}
          {t("back_to_items")}
        </button>

        {/* Header Information */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 bg-linear-to-br from-secondary/30 to-secondary/10 dark:from-white/10 dark:to-white/5 border border-border/50 dark:border-white/10 p-8 rounded-3xl shadow-xl">
          <div className="flex items-center gap-6">
            <div className="w-20 h-20 bg-primary/20 rounded-2xl flex items-center justify-center text-primary shadow-inner shrink-0">
              <Icons.Package className="w-10 h-10" />
            </div>
            <div>
              <h1 className="text-4xl font-black text-foreground mb-2 tracking-tight">
                {item.name}
              </h1>
              {/* flex-wrap added so SKU/unit/price badges wrap on small screens */}
              <div className="flex items-center gap-3 flex-wrap">
                <span className="bg-secondary/50 dark:bg-white/10 px-3 py-1 rounded-lg text-xs font-mono font-bold tracking-wider text-muted-foreground uppercase">
                  SKU: {item.sku}
                </span>
                <span className="text-primary font-black text-sm uppercase flex items-center gap-1.5">
                  <div className="w-2 h-2 bg-primary rounded-full animate-pulse"></div>
                  {item.unit}
                </span>
                <span className="bg-primary/10 text-primary px-3 py-1 rounded-lg text-sm font-black border border-primary/20">
                  {item.sellPrice?.toLocaleString()} EGP
                </span>
              </div>
              {item.description && (
                <p className="mt-4 text-muted-foreground text-sm leading-relaxed max-w-2xl bg-background/40 p-4 rounded-xl border border-border/20 italic">
                  {item.description}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-col items-end gap-2 bg-background/40 p-6 rounded-2xl border border-border/10 backdrop-blur-sm min-w-50">
            <p className="text-xs font-black uppercase text-muted-foreground tracking-widest">
              {t("total_stock")}
            </p>
            <p className="text-6xl font-black text-primary">
              {stocks.reduce(
                (acc, s) => acc + (parseFloat(s.quantity) || 0),
                0,
              )}
            </p>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-border/50 dark:border-white/10 gap-8 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab("stock")}
            className={`pb-4 px-2 text-sm font-black uppercase tracking-widest transition-all relative ${activeTab === "stock" ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
          >
            {t("tabs.stock")}
            {activeTab === "stock" && (
              <div className="absolute bottom-0 left-0 w-full h-1 bg-primary rounded-full"></div>
            )}
          </button>
          <ProtectedAction resource="items" action="view_cost">
            <button
              onClick={() => setActiveTab("pricing")}
              className={`pb-4 px-2 text-sm font-black uppercase tracking-widest transition-all relative ${activeTab === "pricing" ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
            >
              {t("tabs.pricing")}
              {activeTab === "pricing" && (
                <div className="absolute bottom-0 left-0 w-full h-1 bg-primary rounded-full"></div>
              )}
            </button>
          </ProtectedAction>
        </div>

        {activeTab === "stock" ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Left: Stock per Location */}
            <div className="lg:col-span-1 space-y-6">
              <div className="bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 p-6 rounded-2xl shadow-sm">
                <h3 className="text-lg font-black text-foreground mb-6 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center">
                    <Icons.MapPin className="w-4 h-4 text-blue-500" />
                  </div>
                  {t("warehouse_availability")}
                </h3>
                <div className="space-y-4">
                  {stocks.map((stock) => (
                    <div
                      key={stock.locationId}
                      className="flex justify-between items-center p-4 bg-background/50 dark:bg-black/20 rounded-xl border border-border/20 dark:border-white/5 hover:border-primary/30 transition-colors group"
                    >
                      <span className="text-foreground/80 font-bold group-hover:text-primary transition-colors">
                        {stock.locationName}
                      </span>
                      <div className="flex flex-col items-end">
                        <span className="text-2xl font-black text-foreground">
                          {stock.quantity}
                        </span>
                        <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-tighter">
                          {item.unit}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Prices Side Info */}
              <div className="bg-linear-to-br from-primary/10 to-transparent border border-primary/20 p-6 rounded-3xl relative overflow-hidden group">
                <div className="absolute -right-4 -top-4 w-24 h-24 bg-primary/10 rounded-full blur-2xl group-hover:bg-primary/20 transition-all"></div>
                <h3 className="text-lg font-black text-foreground mb-4 flex items-center gap-2">
                  <Icons.Activity className="w-5 h-5 text-primary" />
                  {t("pricing_details")}
                </h3>
                <div className="space-y-4 relative z-10">
                  <ProtectedAction resource="items" action="view_cost">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground font-bold">
                        {t("cost_price_avg")}
                      </span>
                      <span className="text-foreground font-mono font-black">
                        {priceStats?.avgPrice.toLocaleString() ||
                          item.stocks?.[0]?.costPrice ||
                          0}{" "}
                        <span className="text-[10px] opacity-70">EGP</span>
                      </span>
                    </div>
                  </ProtectedAction>
                  <div className="flex justify-between items-center border-t border-border/30 dark:border-white/5 pt-4">
                    <span className="text-sm font-black text-muted-foreground">
                      {t("sell_price")}
                    </span>
                    <div className="text-right">
                      <div className="text-2xl font-black text-primary font-mono">
                        {item.sellPrice?.toLocaleString() || 0}{" "}
                        <span className="text-xs">EGP</span>
                      </div>
                      <ProtectedAction resource="items" action="view_cost">
                        <div className="text-[10px] text-green-500 font-bold">
                          PROFIT: +
                          {priceStats?.avgPrice
                            ? Math.round(
                                ((item.sellPrice - priceStats.avgPrice) /
                                  priceStats.avgPrice) *
                                  100,
                              )
                            : 0}
                          %
                        </div>
                      </ProtectedAction>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Movement Ledger */}
            <div className="lg:col-span-2">
              {/* ── Mobile movement cards — small screens only ── */}
              <div className="md:hidden bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-2xl overflow-hidden shadow-sm">
                <div className="p-6 border-b border-border/50 dark:border-white/10 flex justify-between items-center bg-secondary/80 dark:bg-black/40">
                  <h3 className="text-xl font-bold text-foreground flex items-center gap-2 uppercase tracking-tighter">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                      <Icons.Clock className="w-5 h-5 text-primary" />
                    </div>
                    {t("ledger.title")}
                  </h3>
                </div>
                <div className="max-h-150 overflow-y-auto custom-scrollbar divide-y divide-border/50 dark:divide-white/5">
                  {movements.length === 0 ? (
                    <p className="px-6 py-20 text-center text-muted-foreground italic tracking-widest font-bold opacity-50">
                      {t("ledger.no_movements")}
                    </p>
                  ) : (
                    movements.map((move) => {
                      const isDebit = isMovementDebit(move);
                      return (
                        <div
                          key={move.id}
                          className="p-4 hover:bg-primary/5 transition-colors"
                        >
                          {/* Row 1: type badge + quantity */}
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span
                              className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${movementTypeBadgeClass(move.type)}`}
                            >
                              {getMovementTypeLabel(move.type)}
                            </span>
                            <span
                              className={`font-black font-mono text-base ${isDebit ? "text-red-500" : "text-green-500"}`}
                              dir="ltr"
                            >
                              {isDebit ? "-" : "+"}
                              {move.quantity}
                            </span>
                          </div>
                          {/* Row 2: route */}
                          <div className="flex items-center gap-2 text-sm font-bold opacity-80 mb-1 flex-wrap">
                            <span>
                              {move.fromLocationId
                                ? allLocations.find(
                                    (l) => l.id === move.fromLocationId,
                                  )?.name || t("ledger.warehouse")
                                : "---"}
                            </span>
                            {isRTL ? (
                              <Icons.ArrowLeft className="w-3 h-3 text-muted-foreground/30 shrink-0" />
                            ) : (
                              <Icons.ArrowRight className="w-3 h-3 text-muted-foreground/30 shrink-0" />
                            )}
                            <span className="text-primary">
                              {move.toLocationId
                                ? allLocations.find(
                                    (l) => l.id === move.toLocationId,
                                  )?.name || t("ledger.warehouse")
                                : "---"}
                            </span>
                          </div>
                          {/* Row 3: description + date */}
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[10px] text-muted-foreground italic line-clamp-1 flex-1">
                              {translateDescription(move.description)}
                            </p>
                            <span
                              className="text-[10px] text-muted-foreground font-mono shrink-0"
                              dir="ltr"
                            >
                              {new Date(move.createdAt).toLocaleDateString(
                                locale === "ar" ? "ar-EG" : "en-US",
                              )}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* ── Desktop movement ledger table — medium screens and above ── */}
              <div className="hidden md:block bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-2xl overflow-hidden shadow-sm">
                <div className="p-6 border-b border-border/50 dark:border-white/10 flex justify-between items-center bg-secondary/80 dark:bg-black/40">
                  <h3 className="text-xl font-bold text-foreground flex items-center gap-2 uppercase tracking-tighter">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                      <Icons.Clock className="w-5 h-5 text-primary" />
                    </div>
                    {t("ledger.title")}
                  </h3>
                  <span className="text-[10px] text-muted-foreground uppercase tracking-[0.2em] font-black hidden sm:inline-block bg-white/5 px-3 py-1.5 rounded-full">
                    {t("ledger.subtitle")}
                  </span>
                </div>
                <div className="max-h-150 overflow-y-auto custom-scrollbar">
                  <table
                    className={`w-full ${isRTL ? "text-right" : "text-left"}`}
                  >
                    <thead className="text-[10px] text-muted-foreground uppercase tracking-widest sticky top-0 bg-secondary dark:bg-gray-900 border-b border-border/50 dark:border-white/10 z-10">
                      <tr>
                        <th className="px-6 py-4">{t("ledger.date")}</th>
                        <th className="px-6 py-4">{t("ledger.type")}</th>
                        <th className="px-6 py-4">{t("ledger.route")}</th>
                        <th
                          className={`px-6 py-4 ${isRTL ? "text-left" : "text-right"}`}
                        >
                          {t("ledger.quantity")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50 dark:divide-white/5">
                      {movements.map((move) => (
                        <tr
                          key={move.id}
                          className="hover:bg-primary/5 transition-colors group"
                        >
                          <td
                            className="px-6 py-4 text-xs text-muted-foreground font-mono"
                            dir="ltr"
                          >
                            {new Date(move.createdAt).toLocaleString(
                              locale === "ar" ? "ar-EG" : "en-US",
                            )}
                          </td>
                          <td className="px-6 py-4">
                            <span
                              className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                move.type === "SALE"
                                  ? "bg-red-500/10 text-red-500 border border-red-500/20"
                                  : [
                                        "PURCHASE",
                                        "SALE_RETURN",
                                        "INITIAL",
                                      ].includes(move.type)
                                    ? "bg-green-500/10 text-green-500 border border-green-500/20"
                                    : move.type === "TRANSFER"
                                      ? "bg-blue-500/10 text-blue-500 border border-blue-500/20"
                                      : move.type === "PURCHASE_RETURN"
                                        ? "bg-orange-500/10 text-orange-500 border border-orange-500/20"
                                        : move.type === "ADJUSTMENT"
                                          ? "bg-purple-500/10 text-purple-500 border border-purple-500/20"
                                          : "bg-muted text-muted-foreground font-bold border border-border/50"
                              }`}
                            >
                              {getMovementTypeLabel(move.type)}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-sm text-foreground/90">
                            <div className="flex items-center gap-2 font-bold opacity-80 group-hover:opacity-100 transition-opacity">
                              <span>
                                {move.fromLocationId
                                  ? allLocations.find(
                                      (l) => l.id === move.fromLocationId,
                                    )?.name || t("ledger.warehouse")
                                  : "---"}
                              </span>
                              {isRTL ? (
                                <Icons.ArrowLeft className="w-3 h-3 text-muted-foreground/30" />
                              ) : (
                                <Icons.ArrowRight className="w-3 h-3 text-muted-foreground/30" />
                              )}
                              <span className="text-primary">
                                {move.toLocationId
                                  ? allLocations.find(
                                      (l) => l.id === move.toLocationId,
                                    )?.name || t("ledger.warehouse")
                                  : "---"}
                              </span>
                            </div>
                            <p className="text-[10px] text-muted-foreground mt-1 font-bold italic line-clamp-1">
                              {translateDescription(move.description)}
                            </p>
                          </td>
                          <td
                            className={`px-6 py-4 font-black font-mono text-base ${isRTL ? "text-left" : "text-right"} ${
                              (["SALE", "PURCHASE_RETURN"].includes(
                                move.type,
                              ) &&
                                move.fromLocationId) ||
                              (move.type === "TRANSFER" &&
                                move.fromLocationId) ||
                              (move.type === "ADJUSTMENT" &&
                                move.fromLocationId)
                                ? "text-red-500"
                                : "text-green-500"
                            }`}
                            dir="ltr"
                          >
                            {(["SALE", "PURCHASE_RETURN"].includes(move.type) &&
                              move.fromLocationId) ||
                            (move.type === "TRANSFER" && move.fromLocationId) ||
                            (move.type === "ADJUSTMENT" && move.fromLocationId)
                              ? "-"
                              : "+"}
                            {move.quantity}
                          </td>
                        </tr>
                      ))}
                      {movements.length === 0 && (
                        <tr>
                          <td
                            colSpan="4"
                            className="px-6 py-20 text-center text-muted-foreground italic tracking-widest font-bold opacity-50"
                          >
                            {t("ledger.no_movements")}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Pricing Intelligence Tab */
          <ProtectedAction resource="items" action="view_cost">
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
              {/* Stats Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-linear-to-br from-indigo-500/10 to-transparent border border-indigo-500/20 p-6 rounded-3xl">
                  <p className="text-xs font-black uppercase text-indigo-500/70 tracking-widest mb-2">
                    {t("pricing.stats.weighted_avg")}
                  </p>
                  <div className="flex items-end gap-2">
                    <p className="text-3xl font-black text-indigo-500 font-mono">
                      {priceStats?.avgPrice.toLocaleString() || 0}
                    </p>
                    <span className="text-sm text-muted-foreground font-bold mb-1">
                      EGP
                    </span>
                  </div>
                </div>
                <div className="bg-linear-to-br from-violet-500/10 to-transparent border border-violet-500/20 p-6 rounded-3xl">
                  <p className="text-xs font-black uppercase text-violet-500/70 tracking-widest mb-2">
                    {t("pricing.stats.last_cost")}
                  </p>
                  <div className="flex items-end gap-2">
                    <p className="text-3xl font-black text-violet-500 font-mono">
                      {priceStats?.lastPrice.toLocaleString() || 0}
                    </p>
                    <span className="text-sm text-muted-foreground font-bold mb-1">
                      EGP
                    </span>
                  </div>
                </div>
                <div
                  className={`bg-linear-to-br border p-6 rounded-3xl ${priceStats?.priceChange > 0 ? "from-red-500/10 border-red-500/20" : "from-green-500/10 border-green-500/20"}`}
                >
                  <p
                    className={`text-xs font-black uppercase tracking-widest mb-2 ${priceStats?.priceChange > 0 ? "text-red-500/70" : "text-green-500/70"}`}
                  >
                    {t("pricing.stats.trend")}
                  </p>
                  <div className="flex items-center gap-2">
                    {priceStats?.priceChange > 0 ? (
                      <Icons.TrendingUp className="w-8 h-8 text-red-500" />
                    ) : (
                      <Icons.TrendingDown className="w-8 h-8 text-green-500" />
                    )}
                    <p
                      className={`text-3xl font-black font-mono ${priceStats?.priceChange > 0 ? "text-red-500" : "text-green-500"}`}
                    >
                      {Math.abs(Math.round(priceStats?.priceChange || 0))}%
                    </p>
                  </div>
                </div>
                <div className="bg-linear-to-br from-amber-500/10 to-transparent border border-amber-500/20 p-6 rounded-3xl">
                  <p className="text-xs font-black uppercase text-amber-500/70 tracking-widest mb-2">
                    {t("pricing.stats.min_max")}
                  </p>
                  <p className="text-sm font-black text-foreground/80 font-mono">
                    MIN:{" "}
                    <span className="text-amber-600">
                      {priceStats?.minPrice.toLocaleString()}
                    </span>{" "}
                    / MAX:{" "}
                    <span className="text-orange-600">
                      {priceStats?.maxPrice.toLocaleString()}
                    </span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Price History */}
                <div>
                  {/* ── Mobile price history cards — small screens only ── */}
                  <div className="md:hidden bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-3xl overflow-hidden shadow-sm">
                    <div className="p-6 border-b border-border/50 dark:border-white/10 flex items-center gap-3">
                      <Icons.Activity className="w-5 h-5 text-primary" />
                      <h3 className="text-xl font-bold uppercase tracking-tighter">
                        {t("pricing.history.title")}
                      </h3>
                    </div>
                    <div className="max-h-120 overflow-y-auto custom-scrollbar divide-y divide-border/20">
                      {priceHistory.map((record) => (
                        <div
                          key={record.id}
                          className="p-4 flex items-center justify-between gap-3 hover:bg-primary/5 transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-black uppercase shrink-0 ${
                                record.source === "INITIAL"
                                  ? "bg-amber-500/10 text-amber-500"
                                  : record.source === "ADJUSTMENT"
                                    ? "bg-indigo-500/10 text-indigo-500"
                                    : "bg-blue-500/10 text-blue-500"
                              }`}
                            >
                              {record.source === "INITIAL"
                                ? t("pricing.history.initial")
                                : record.source === "ADJUSTMENT"
                                  ? t("pricing.history.adjustment")
                                  : t("pricing.history.purchase")}
                            </span>
                            <div className="min-w-0">
                              <span
                                className="text-[10px] font-mono opacity-70 block"
                                dir="ltr"
                              >
                                {new Date(record.date).toLocaleDateString(
                                  locale === "ar" ? "ar-EG" : "en-US",
                                )}
                              </span>
                              <span className="text-sm font-bold">
                                {t("pricing.history.qty")}: {record.quantity}
                              </span>
                            </div>
                          </div>
                          <span className="font-black font-mono text-sm shrink-0">
                            {record.costPrice.toLocaleString()} EGP
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* ── Desktop price history table — medium screens and above ── */}
                  <div className="hidden md:block bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-3xl overflow-hidden shadow-sm">
                    <div className="p-6 border-b border-border/50 dark:border-white/10 flex items-center gap-3">
                      <Icons.Activity className="w-5 h-5 text-primary" />
                      <h3 className="text-xl font-bold uppercase tracking-tighter">
                        {t("pricing.history.title")}
                      </h3>
                    </div>
                    <div className="max-h-120 overflow-y-auto custom-scrollbar">
                      <table className="w-full text-sm">
                        <thead className="text-[10px] text-muted-foreground uppercase tracking-widest sticky top-0 bg-secondary dark:bg-gray-900 z-10">
                          <tr>
                            <th className="px-6 py-4 text-start">
                              {t("pricing.history.date")}
                            </th>
                            <th className="px-6 py-4 text-start">
                              {t("pricing.history.source")}
                            </th>
                            <th className="px-6 py-4 text-center">
                              {t("pricing.history.qty")}
                            </th>
                            <th className="px-6 py-4 text-end">
                              {t("pricing.history.cost")}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/20">
                          {priceHistory.map((record) => (
                            <tr
                              key={record.id}
                              className="hover:bg-primary/5 transition-colors"
                            >
                              <td
                                className="px-6 py-4 font-mono text-xs opacity-70"
                                dir="ltr"
                              >
                                {new Date(record.date).toLocaleDateString(
                                  locale === "ar" ? "ar-EG" : "en-US",
                                )}
                              </td>
                              <td className="px-6 py-4">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                                    record.source === "INITIAL"
                                      ? "bg-amber-500/10 text-amber-500"
                                      : record.source === "ADJUSTMENT"
                                        ? "bg-indigo-500/10 text-indigo-500"
                                        : "bg-blue-500/10 text-blue-500"
                                  }`}
                                >
                                  {record.source === "INITIAL"
                                    ? t("pricing.history.initial")
                                    : record.source === "ADJUSTMENT"
                                      ? t("pricing.history.adjustment")
                                      : t("pricing.history.purchase")}
                                </span>
                              </td>
                              <td className="px-6 py-4 text-center font-bold">
                                {record.quantity}
                              </td>
                              <td className="px-6 py-4 text-end font-black font-mono">
                                {record.costPrice.toLocaleString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Branch Comparison */}
                <div className="bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-3xl p-8 space-y-6">
                  <h3 className="text-xl font-bold uppercase tracking-tighter flex items-center gap-2">
                    <Icons.Globe className="w-5 h-5 text-primary" />
                    {t("pricing.location_compare.title")}
                  </h3>
                  <div className="space-y-4">
                    {locationPrices.map((loc) => {
                      const locationName =
                        allLocations.find((l) => l.id === loc.locationId)
                          ?.name || loc.locationId;
                      return (
                        <div
                          key={loc.locationId}
                          className="bg-background/40 p-5 rounded-2xl border border-border/20 flex flex-col gap-4"
                        >
                          <div className="flex justify-between items-center">
                            <span className="font-black text-foreground/90 uppercase text-xs tracking-widest">
                              {locationName}
                            </span>
                            <button
                              onClick={() =>
                                router.push(
                                  `/locations/${loc.locationId}/inventory`,
                                )
                              }
                              className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
                            >
                              <Icons.Maximize2 className="w-4 h-4 opacity-50 hover:opacity-100" />
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                              <p className="text-[10px] text-muted-foreground font-bold uppercase">
                                {t("pricing.location_compare.avg_cost")}
                              </p>
                              <p className="text-xl font-black font-mono">
                                {loc.avgPrice.toLocaleString()}{" "}
                                <span className="text-[10px] opacity-50">
                                  EGP
                                </span>
                              </p>
                            </div>
                            <div className="space-y-1 text-end">
                              <p className="text-[10px] text-muted-foreground font-bold uppercase">
                                {t("pricing.location_compare.last_cost")}
                              </p>
                              <p className="text-xl font-black font-mono text-primary">
                                {loc.lastPrice.toLocaleString()}{" "}
                                <span className="text-[10px] opacity-50">
                                  EGP
                                </span>
                              </p>
                            </div>
                          </div>
                          <div className="w-full h-1 bg-border/20 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary"
                              style={{
                                width: `${Math.min(100, (loc.avgPrice / (priceStats?.maxPrice || 1)) * 100)}%`,
                              }}
                            ></div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </ProtectedAction>
        )}
      </div>
    </DashboardLayout>
  );
}
