// src/app/[locale]/items/page.jsx

"use client";

import { useState, useEffect } from "react";
import DashboardLayout from "@/app/components/DashboardLayout";
import Icons from "@/components/Icons";
import { Link, useRouter } from "@/i18n/navigation";
import { getItems, toggleItemStatus } from "@/app/core/services/item.service";
import { getCategories } from "@/app/core/services/category.service";
import { useTranslations, useLocale } from "next-intl";
import ProtectedAction from "@/components/ProtectedAction";
import ProtectedRoute from "@/components/ProtectedRoute";

export default function ItemsPage() {
  const t = useTranslations("Items");
  const ct = useTranslations("Common");
  const locale = useLocale();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("all"); // all, active, inactive, outOfStock
  const [filterCategory, setFilterCategory] = useState("all");
  const [sortBy, setSortBy] = useState("name"); // name, quantity, price
  const [items, setItems] = useState([]);
  const [categoriesData, setCategoriesData] = useState([]);

  useEffect(() => {
    const loadData = async () => {
      const [itemsData, catsData] = await Promise.all([
        getItems(),
        getCategories(),
      ]);
      setItems(itemsData);
      setCategoriesData(catsData);
    };

    loadData();
  }, []);

  // Get stock status
  const getStockStatus = (item) => {
    if (item.quantity === 0) {
      return {
        status: "outOfStock",
        icon: "🔴",
        text: t("out_of_stock_status"),
        color: "text-red-400",
        bgColor: "bg-red-500/10",
      };
    }
    if (item.quantity <= item.minQuantity) {
      return {
        status: "lowStock",
        icon: "🟡",
        text: t("low_stock"),
        color: "text-yellow-400",
        bgColor: "bg-yellow-500/10",
      };
    }
    return {
      status: "inStock",
      icon: "🟢",
      text: t("available"),
      color: "text-green-400",
      bgColor: "bg-green-500/10",
    };
  };

  const handleToggleStatus = async (itemId) => {
    const result = await toggleItemStatus(itemId);

    if (!result.success) {
      console.error(result.error);
      return;
    }

    // Refresh UI state
    setItems((prev) =>
      prev.map((item) => (item.id === itemId ? result.data : item)),
    );
  };

  // Filter and sort items
  const filteredItems = items
    .filter((item) => {
      // Search filter
      const matchesSearch =
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.sku.toLowerCase().includes(searchQuery.toLowerCase());

      // Status filter
      let matchesStatus = true;
      if (filterStatus === "active") matchesStatus = item.isActive;
      if (filterStatus === "inactive") matchesStatus = !item.isActive;
      if (filterStatus === "outOfStock") matchesStatus = item.quantity === 0;

      // Category filter
      const matchesCategory =
        filterCategory === "all" || item.categoryId === filterCategory;

      return matchesSearch && matchesStatus && matchesCategory;
    })
    .sort((a, b) => {
      if (sortBy === "name")
        return a.name.localeCompare(b.name, locale === "ar" ? "ar" : "en");
      if (sortBy === "quantity") return a.quantity - b.quantity;
      if (sortBy === "price") return a.sellPrice - b.sellPrice;
      return 0;
    });

  // Use real category data for filter
  const categories = [
    { id: "all", name: t("all_categories") },
    ...categoriesData,
  ];

  const getCategoryName = (id) => {
    const cat = categoriesData.find((c) => c.id === id);
    return cat ? cat.name : t("no_category");
  };

  return (
    <ProtectedRoute resource="items" action="view">
      <DashboardLayout>
        <div className="space-y-6">
          {/* ① Top Bar (Header) */}
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4 w-full md:w-auto">
              <div className="w-12 h-12 bg-primary/20 rounded-xl flex items-center justify-center shrink-0">
                <Icons.Package className="text-primary w-6 h-6" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-foreground">
                  {t("title")}
                </h1>
                <p className="text-sm text-muted-foreground whitespace-nowrap">
                  {t("total_items")}:{" "}
                  <span className="text-primary font-bold">{items.length}</span>
                </p>
              </div>
            </div>

            <div className="flex gap-3 w-full md:w-auto">
              <ProtectedAction resource="items" action="import">
                <Link href="/items/import" className="flex-1 md:flex-none">
                  <button className="w-full px-6 py-3 bg-secondary/30 dark:bg-white/5 hover:bg-secondary/50 dark:hover:bg-white/10 text-foreground border border-border dark:border-white/10 rounded-xl font-bold transition-all flex items-center justify-center gap-2">
                    <Icons.Upload className="w-5 h-5" />
                    {t("import")}
                  </button>
                </Link>
              </ProtectedAction>
              <ProtectedAction resource="items" action="create">
                <Link href="/items/add" className="flex-1 md:flex-none">
                  <button className="w-full px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold transition-all shadow-lg shadow-primary/25 flex items-center justify-center gap-2">
                    <Icons.Plus className="w-5 h-5" />
                    {t("add_new")}
                  </button>
                </Link>
              </ProtectedAction>
            </div>
          </div>

          {/* ② Control Bar */}
          <div className="bg-secondary/30 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-xl p-5 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {/* Search */}
              <div className="md:col-span-2">
                <label className="text-xs text-muted-foreground mb-2 block font-bold uppercase tracking-wider">
                  {t("search_label")}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t("search_placeholder")}
                    className={`w-full bg-background dark:bg-black/30 border border-border dark:border-white/10 rounded-lg py-2.5 ${locale === "ar" ? "pr-10 pl-4" : "pl-10 pr-4"} text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary/50 transition-colors font-medium`}
                  />
                  <Icons.Search
                    className={`absolute ${locale === "ar" ? "left-3" : "right-3"} top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5`}
                  />
                </div>
              </div>

              {/* Filter by Status */}
              <div>
                <label className="text-xs text-muted-foreground mb-2 block font-bold uppercase tracking-wider">
                  {t("status_label")}
                </label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="w-full bg-background dark:bg-black/30 border border-border dark:border-white/10 rounded-lg px-4 py-2.5 text-foreground focus:outline-none focus:border-primary/50 transition-colors font-medium"
                >
                  <option value="all">{ct("all")}</option>
                  <option value="active">{t("active")}</option>
                  <option value="inactive">{t("inactive")}</option>
                  <option value="outOfStock">{t("out_of_stock")}</option>
                </select>
              </div>

              {/* Filter by Category */}
              <div>
                <label className="text-xs text-muted-foreground mb-2 block font-bold uppercase tracking-wider">
                  {t("category_label")}
                </label>
                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  className="w-full bg-background dark:bg-black/30 border border-border dark:border-white/10 rounded-lg px-4 py-2.5 text-foreground focus:outline-none focus:border-primary/50 transition-colors font-medium"
                >
                  {categories.map((cat) => (
                    <option
                      key={cat.id}
                      value={cat.id}
                      className="bg-background dark:bg-gray-900"
                    >
                      {cat.name}{" "}
                      {cat.id !== "all" ? `(${cat.itemCount || 0})` : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Sort Options */}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span className="text-sm text-muted-foreground font-bold">
                {t("sort_by")}:
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setSortBy("name")}
                  className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all ${
                    sortBy === "name"
                      ? "bg-primary text-white shadow-md shadow-primary/20"
                      : "bg-background hover:bg-secondary/50 text-muted-foreground hover:text-foreground border border-border/50"
                  }`}
                >
                  {t("name")}
                </button>
                <button
                  onClick={() => setSortBy("quantity")}
                  className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all ${
                    sortBy === "quantity"
                      ? "bg-primary text-white shadow-md shadow-primary/20"
                      : "bg-background hover:bg-secondary/50 text-muted-foreground hover:text-foreground border border-border/50"
                  }`}
                >
                  {t("quantity")}
                </button>
                <button
                  onClick={() => setSortBy("price")}
                  className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all ${
                    sortBy === "price"
                      ? "bg-primary text-white shadow-md shadow-primary/20"
                      : "bg-background hover:bg-secondary/50 text-muted-foreground hover:text-foreground border border-border/50"
                  }`}
                >
                  {t("price")}
                </button>
              </div>
            </div>
          </div>

          {/* ③ Items — Mobile card list (small screens only) */}
          <div className="md:hidden space-y-3">
            {filteredItems.length === 0 ? (
              <div className="bg-secondary/20 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-2xl p-12 flex flex-col items-center gap-4">
                <div className="w-16 h-16 bg-secondary/30 dark:bg-white/5 rounded-full flex items-center justify-center">
                  <Icons.Package className="w-8 h-8 opacity-20" />
                </div>
                <p className="font-bold text-muted-foreground">
                  {t("no_items")}
                </p>
              </div>
            ) : (
              filteredItems.map((item) => {
                const stockStatus = getStockStatus(item);
                return (
                  <div
                    key={item.id}
                    className="bg-secondary/20 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-2xl p-4 shadow-sm"
                  >
                    {/* Row 1 — name + SKU + action buttons */}
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center shrink-0">
                          <Icons.Package className="text-primary w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <Link
                            href={`/items/${item.id}`}
                            className="hover:text-primary transition-colors font-bold text-foreground block truncate"
                          >
                            {item.name}
                          </Link>
                          <span className="text-muted-foreground font-mono text-xs">
                            {item.sku}
                          </span>
                        </div>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <ProtectedAction resource="items" action="edit">
                          <button
                            onClick={() =>
                              router.push(`/items/${item.id}/edit`)
                            }
                            className="p-2 bg-blue-500/10 hover:bg-blue-500 text-blue-500 hover:text-white rounded-lg transition-all"
                            title={t("edit")}
                          >
                            <Icons.Edit className="w-4 h-4" />
                          </button>
                        </ProtectedAction>
                        <ProtectedAction resource="items" action="delete">
                          <button
                            onClick={() => handleToggleStatus(item.id)}
                            className={`p-2 rounded-lg transition-all ${
                              item.isActive
                                ? "bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white"
                                : "bg-green-500/10 hover:bg-green-500 text-green-500 hover:text-white"
                            }`}
                            title={
                              item.isActive ? t("deactivate") : t("activate")
                            }
                          >
                            {item.isActive ? (
                              <Icons.EyeOff className="w-4 h-4" />
                            ) : (
                              <Icons.Eye className="w-4 h-4" />
                            )}
                          </button>
                        </ProtectedAction>
                      </div>
                    </div>

                    {/* Row 2 — category + stock status */}
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="bg-secondary/50 dark:bg-white/5 px-2 py-1 rounded-md text-xs font-bold text-muted-foreground">
                        {getCategoryName(item.categoryId)}
                      </span>
                      <span
                        className={`text-xs font-black ${stockStatus.color}`}
                      >
                        {stockStatus.icon} {stockStatus.text}
                      </span>
                    </div>

                    {/* Row 3 — quantity, min qty, sell price */}
                    <div className="flex items-end gap-4">
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase font-bold mb-0.5">
                          {t("quantity")}
                        </p>
                        <span
                          className={`font-black text-sm ${stockStatus.color}`}
                        >
                          {item.quantity} {item.unit}
                        </span>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase font-bold mb-0.5">
                          {t("min_qty")}
                        </p>
                        <span className="text-muted-foreground font-bold text-sm">
                          {item.minQuantity}
                        </span>
                      </div>
                      <div className="ms-auto text-end">
                        <p className="text-[10px] text-muted-foreground uppercase font-bold mb-0.5">
                          {t("sell_price")}
                        </p>
                        <span className="text-foreground font-black font-mono text-sm">
                          {item.sellPrice.toLocaleString()}{" "}
                          <span className="text-[10px] text-muted-foreground">
                            {ct("currency_egp")}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* ③ Items Table — desktop (medium screens and above) */}
          <div className="hidden md:block bg-secondary/20 dark:bg-white/5 border border-border/50 dark:border-white/10 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-start">
                <thead className="bg-secondary/50 dark:bg-black/40 border-b border-border/50 dark:border-white/10">
                  <tr>
                    <th className="px-6 py-4 text-start text-xs font-black uppercase tracking-widest text-muted-foreground">
                      {t("name")}
                    </th>
                    <th className="px-6 py-4 text-start text-xs font-black uppercase tracking-widest text-muted-foreground">
                      {t("sku")}
                    </th>
                    <th className="px-6 py-4 text-start text-xs font-black uppercase tracking-widest text-muted-foreground">
                      {t("category")}
                    </th>
                    <th className="px-6 py-4 text-start text-xs font-black uppercase tracking-widest text-muted-foreground">
                      {t("quantity")}
                    </th>
                    <th className="px-6 py-4 text-start text-xs font-black uppercase tracking-widest text-muted-foreground">
                      {t("min_qty")}
                    </th>
                    <th className="px-6 py-4 text-start text-xs font-black uppercase tracking-widest text-muted-foreground">
                      {t("sell_price")}
                    </th>
                    <th className="px-6 py-4 text-center text-xs font-black uppercase tracking-widest text-muted-foreground">
                      {t("actions")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30 dark:divide-white/5">
                  {filteredItems.length === 0 ? (
                    <tr>
                      <td
                        colSpan="7"
                        className="px-6 py-20 text-center text-muted-foreground"
                      >
                        <div className="flex flex-col items-center gap-4">
                          <div className="w-16 h-16 bg-secondary/30 dark:bg-white/5 rounded-full flex items-center justify-center">
                            <Icons.Package className="w-8 h-8 opacity-20" />
                          </div>
                          <p className="font-bold">{t("no_items")}</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredItems.map((item) => {
                      const stockStatus = getStockStatus(item);
                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-white/1 dark:hover:bg-white/1 transition-colors group"
                        >
                          <td className="px-6 py-5">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center shrink-0">
                                <Icons.Package className="text-primary w-5 h-5" />
                              </div>
                              <Link
                                href={`/items/${item.id}`}
                                className="hover:text-primary transition-colors font-bold text-foreground"
                              >
                                {item.name}
                              </Link>
                            </div>
                          </td>
                          <td className="px-6 py-5 text-muted-foreground font-mono text-sm">
                            {item.sku}
                          </td>
                          <td className="px-6 py-5">
                            <span className="bg-secondary/50 dark:bg-white/5 px-2 py-1 rounded-md text-xs font-bold text-muted-foreground whitespace-nowrap">
                              {getCategoryName(item.categoryId)}
                            </span>
                          </td>
                          <td className="px-6 py-5">
                            <span
                              className={`font-black text-sm ${stockStatus.color} whitespace-nowrap`}
                            >
                              {item.quantity} {item.unit}
                            </span>
                          </td>
                          <td className="px-6 py-5 text-muted-foreground font-bold text-sm">
                            {item.minQuantity}
                          </td>
                          <td className="px-6 py-5 text-foreground font-black font-mono">
                            {item.sellPrice.toLocaleString()}{" "}
                            <span className="text-[10px] text-muted-foreground">
                              {ct("currency_egp")}
                            </span>
                          </td>
                          <td className="px-6 py-5">
                            <div className="flex items-center justify-center gap-2">
                              <ProtectedAction resource="items" action="edit">
                                <button
                                  onClick={() =>
                                    router.push(`/items/${item.id}/edit`)
                                  }
                                  className="p-2 bg-blue-500/10 hover:bg-blue-500 text-blue-500 hover:text-white rounded-lg transition-all"
                                  title={t("edit")}
                                >
                                  <Icons.Edit className="w-4 h-4" />
                                </button>
                              </ProtectedAction>
                              <ProtectedAction resource="items" action="delete">
                                <button
                                  onClick={() => handleToggleStatus(item.id)}
                                  className={`p-2 rounded-lg transition-all ${
                                    item.isActive
                                      ? "bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white"
                                      : "bg-green-500/10 hover:bg-green-500 text-green-500 hover:text-white"
                                  }`}
                                  title={
                                    item.isActive
                                      ? t("deactivate")
                                      : t("activate")
                                  }
                                >
                                  {item.isActive ? (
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

          {/* Summary Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
            <div className="bg-green-500/5 dark:bg-green-500/10 border border-green-500/20 rounded-2xl p-6 flex justify-between items-center shadow-sm hover:shadow-green-500/10 transition-all hover:scale-[1.02] group">
              <div className="flex flex-col">
                <span className="text-xs font-black uppercase text-green-600/70 dark:text-green-400/70 tracking-wider mb-1">
                  {t("available")}
                </span>
                <p className="text-4xl font-black text-green-600 dark:text-green-400">
                  {
                    items.filter((i) => getStockStatus(i).status === "inStock")
                      .length
                  }
                </p>
              </div>
              <div className="w-14 h-14 bg-linear-to-tr from-green-500/20 to-emerald-500/20 rounded-2xl flex items-center justify-center group-hover:rotate-6 transition-transform">
                <Icons.CheckCircle className="w-8 h-8 text-green-500" />
              </div>
            </div>

            <div className="bg-amber-500/5 dark:bg-amber-500/10 border border-amber-500/20 rounded-2xl p-6 flex justify-between items-center shadow-sm hover:shadow-amber-500/10 transition-all hover:scale-[1.02] group">
              <div className="flex flex-col">
                <span className="text-xs font-black uppercase text-amber-600/70 dark:text-amber-400/70 tracking-wider mb-1">
                  {t("low_stock")}
                </span>
                <p className="text-4xl font-black text-amber-600 dark:text-amber-400">
                  {
                    items.filter((i) => getStockStatus(i).status === "lowStock")
                      .length
                  }
                </p>
              </div>
              <div className="w-14 h-14 bg-linear-to-tr from-amber-500/20 to-orange-500/20 rounded-2xl flex items-center justify-center group-hover:rotate-6 transition-transform">
                <Icons.AlertTriangle className="w-8 h-8 text-amber-500" />
              </div>
            </div>

            <div className="bg-red-500/5 dark:bg-red-500/10 border border-red-500/20 rounded-2xl p-6 flex justify-between items-center shadow-sm hover:shadow-red-500/10 transition-all hover:scale-[1.02] group">
              <div className="flex flex-col">
                <span className="text-xs font-black uppercase text-red-600/70 dark:text-red-400/70 tracking-wider mb-1">
                  {t("out_of_stock")}
                </span>
                <p className="text-4xl font-black text-red-600 dark:text-red-400">
                  {
                    items.filter(
                      (i) => getStockStatus(i).status === "outOfStock",
                    ).length
                  }
                </p>
              </div>
              <div className="w-14 h-14 bg-linear-to-tr from-red-500/20 to-rose-500/20 rounded-2xl flex items-center justify-center group-hover:rotate-6 transition-transform">
                <Icons.AlertCircle className="w-8 h-8 text-red-500" />
              </div>
            </div>
          </div>
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  );
}
