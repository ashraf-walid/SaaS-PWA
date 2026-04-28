"use client";

import React, { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  ShoppingCart,
  ChevronDown,
  Lock,
  Plus,
  List,
  Banknote,
  RotateCcw,
  Package,
  Upload,
  Users,
  Factory,
  RefreshCw,
  Wifi,
  WifiOff,
  Settings,
  Truck,
  Wallet,
  LogOut,
  Menu,
  X,
} from "@/components/Icons";
import { Link } from "@/i18n/navigation";
import { ThemeToggle } from "@/components/ThemeToggle";
import LanguageToggle from "@/components/LanguageToggle";
import { useTranslations, useLocale } from "next-intl";
import { useUser } from "@/app/contexts/UserContext";
import { NAVIGATION_CONFIG } from "@/app/core/constants/navigation";
import Icons from "@/components/Icons";

const colorClasses = {
  green: "bg-green-500/10 text-green-600 group-hover:bg-green-500 group-hover:text-white",
  blue: "bg-blue-500/10 text-blue-600 group-hover:bg-blue-500 group-hover:text-white",
  purple: "bg-purple-500/10 text-purple-600 group-hover:bg-purple-500 group-hover:text-white",
  red: "bg-red-500/10 text-red-600 group-hover:bg-red-500 group-hover:text-white",
  orange: "bg-orange-500/10 text-orange-600 group-hover:bg-orange-500 group-hover:text-white",
  cyan: "bg-cyan-500/10 text-cyan-600 group-hover:bg-cyan-500 group-hover:text-white",
  indigo: "bg-indigo-500/10 text-indigo-600 group-hover:bg-indigo-500 group-hover:text-white",
  rose: "bg-rose-500/10 text-rose-600 group-hover:bg-rose-500 group-hover:text-white",
  teal: "bg-teal-500/10 text-teal-600 group-hover:bg-teal-500 group-hover:text-white",
  violet: "bg-violet-500/10 text-violet-600 group-hover:bg-violet-500 group-hover:text-white",
  amber: "bg-amber-500/10 text-amber-600 group-hover:bg-amber-500 group-hover:text-white",
  pink: "bg-pink-500/10 text-pink-600 group-hover:bg-pink-500 group-hover:text-white",
  sky: "bg-sky-500/10 text-sky-600 group-hover:bg-sky-500 group-hover:text-white",
  emerald: "bg-emerald-500/10 text-emerald-600 group-hover:bg-emerald-500 group-hover:text-white",
  fuchsia: "bg-fuchsia-500/10 text-fuchsia-600 group-hover:bg-fuchsia-500 group-hover:text-white",
};

export default function TopStatusBar({
  licenseStatus,
  isOnline,
  isSyncing,
  businessName,
  licenseToken,
  isSideMenuOpen = false,
  onMenuToggle = () => {},
}) {
  const { logout, currentUser, can } = useUser();
  const t = useTranslations("Common");
  const st = useTranslations("Subscription");
  const locale = useLocale();
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState(null);
  const menusRef = useRef({});
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  // Close menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (openMenuId && menusRef.current[openMenuId] && !menusRef.current[openMenuId].contains(event.target)) {
        setOpenMenuId(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [openMenuId]);

  const getLicenseDisplay = () => {
    switch (licenseStatus) {
      case "ACTIVE":
        return {
          icon: "📈",
          text: t("active_license"),
          color: "text-green-500 dark:text-green-400",
        };
      case "PENDING_APPROVAL":
        return {
          icon: "📥",
          text: t("pending_approval"),
          color: "text-yellow-600 dark:text-yellow-400",
        };
      case "EXPIRED":
      case "REJECTED":
        return {
          icon: "🔴",
          text: t("expired_license"),
          color: "text-red-600 dark:text-red-400",
        };
      default:
        return {
          icon: "🛠️",
          text: t("unknown_status"),
          color: "text-muted-foreground",
        };
    }
  };

  const license = getLicenseDisplay();

  // Parse expiry from JWT
  const jwtPayload = (() => {
    try {
      if (!licenseToken) return null;
      const base64 = licenseToken
        .split(".")[1]
        .replace(/-/g, "+")
        .replace(/_/g, "/");
      return JSON.parse(
        decodeURIComponent(
          window
            .atob(base64)
            .split("")
            .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
            .join(""),
        ),
      );
    } catch {
      return null;
    }
  })();
  const expiresAt = jwtPayload?.expiresAt;
  const daysRemaining = expiresAt
    ? Math.ceil((new Date(expiresAt) - new Date()) / (1000 * 60 * 60 * 24))
    : null;
  const daysColor =
    daysRemaining === null
      ? ""
      : daysRemaining <= 3
        ? "text-red-500"
        : daysRemaining <= 7
          ? "text-amber-500"
          : "text-emerald-500";

  const isOpLocked = licenseStatus !== "ACTIVE";

  const QuickActionMenu = ({ item }) => {
    const isOpen = openMenuId === item.id;
    const Icon = Icons[item.icon];

    return (
      <div className="relative" ref={(el) => (menusRef.current[item.id] = el)}>
        <button
          onClick={() => setOpenMenuId(isOpen ? null : item.id)}
          className={`flex items-center gap-2 px-3 py-2 rounded-xl transition-all duration-200 border border-transparent ${isOpen ? "bg-primary/10 text-primary border-primary/20" : "hover:bg-black/5 dark:hover:bg-white/5 text-muted-foreground hover:text-foreground"}`}
        >
          {Icon && <Icon className="w-5 h-5" />}
          <span className="text-sm font-bold hidden sm:inline-block">
            {t(item.label)}
          </span>
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
          />
        </button>

        {isOpen && (
          <div
            className={`absolute top-full mt-2 w-56 bg-background dark:bg-gray-900 rounded-xl shadow-xl border border-gray-700 dark:border-white/10 overflow-hidden animate-in fade-in zoom-in-95 duration-200 z-50 ${locale === "ar" ? "left-0" : "right-0"}`}
          >
            <div className="p-1">
              {item.quickActions.filter(action => !action.resource || can(action.resource, 'view')).map((action, idx) => {
                  const ActionIcon = Icons[action.icon];
                  const isLocked = isOpLocked && !action.skipLock;
                  
                  return (
                    <React.Fragment key={action.id}>
                      {idx > 0 && action.id.includes('return') && <div className="h-px bg-border/50 dark:bg-white/10 my-1"></div>}
                      <Link
                        href={isLocked ? "#" : action.href}
                        onClick={(e) => {
                          if (isLocked) e.preventDefault();
                          setOpenMenuId(null);
                        }}
                        className={`flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors group ${isLocked ? "opacity-50 cursor-not-allowed" : action.color === 'red' || action.color === 'rose' ? "text-red-600 hover:bg-red-500/10" : "text-foreground hover:bg-black/5 dark:hover:bg-white/5"}`}
                      >
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${isLocked ? "bg-gray-500/10 text-gray-500" : colorClasses[action.color] || "bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white"}`}
                        >
                          {isLocked ? <Lock className="w-4 h-4" /> : ActionIcon && <ActionIcon className="w-4 h-4" />}
                        </div>
                        <div>
                          <div className="font-bold">{t(action.label)}</div>
                          <div className="text-[10px] text-muted-foreground line-clamp-1">
                            {isLocked ? t("locked") : action.label.split('.').pop().replace(/_/g, ' ')}
                          </div>
                        </div>
                      </Link>
                    </React.Fragment>
                  );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="bg-background/60 dark:bg-black/40 backdrop-blur-xl border-b border-border/50 dark:border-white/10 px-3 md:px-6 py-3 sticky top-0 z-50 transition-colors duration-300 print:hidden">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 md:gap-6">
          {/* Hamburger Button — mobile only */}
          <button
            onClick={onMenuToggle}
            className="md:hidden p-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-colors flex-shrink-0"
            aria-label="Toggle navigation"
          >
            {isSideMenuOpen ? (
              <X className="w-5 h-5 text-muted-foreground" />
            ) : (
              <Menu className="w-5 h-5 text-muted-foreground" />
            )}
          </button>

          {/* License Status — desktop only */}
          <div className="hidden md:flex items-center gap-2">
            <span className="text-xl">{license.icon}</span>
            <span className={`text-sm font-medium ${license.color}`}>
              {license.text}
            </span>
            {daysRemaining !== null && (
              <span
                className={`text-xs font-bold px-2 py-0.5 rounded-full bg-secondary/80 ${daysColor}`}
              >
                {daysRemaining > 0
                  ? `${daysRemaining} ${t("day_unit")}`
                  : t("expired_license")}
              </span>
            )}
          </div>

          {/* Connection Status — desktop only */}
          <div
            className={`hidden md:flex items-center gap-2 ${locale === "ar" ? "border-r" : "border-l"} border-border/50 dark:border-white/10 ${locale === "ar" ? "pr-6" : "pl-6"}`}
          >
            {isSyncing ? (
              <>
                <RefreshCw className="text-blue-500 animate-spin" />
                <span className="text-sm text-blue-500 font-medium">
                  {t("syncing")}
                </span>
              </>
            ) : isOnline ? (
              <>
                <Wifi className="text-green-500" />
                <span className="text-sm text-green-500 font-medium">
                  {t("online")}
                </span>
              </>
            ) : (
              <>
                <WifiOff className="text-muted-foreground" />
                <span className="text-sm text-muted-foreground">
                  {t("offline")}
                </span>
              </>
            )}
          </div>

          {/* Business Name — always visible; border separator only on desktop */}
          <div
            className={`flex items-center gap-1.5 md:gap-2 ${locale === "ar" ? "md:pr-6 md:border-r" : "md:pl-6 md:border-l"} md:border-border/50 md:dark:border-white/10`}
          >
            <span className="text-xl">🏪</span>
            <span className="text-sm font-bold text-foreground truncate max-w-[130px] md:max-w-none">
              {businessName}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {/* Quick-access menus — desktop only (all available via Side Menu on mobile) */}
          {(licenseStatus === "ACTIVE" || licenseStatus === "EXPIRED") && (
            <div className="hidden md:flex items-center">
              {NAVIGATION_CONFIG.filter(item => item.quickActions && can(item.resource, 'view')).map(item => (
                <QuickActionMenu key={item.id} item={item} />
              ))}
            </div>
          )}

          <div className="hidden md:block h-6 w-px bg-border/50 dark:bg-white/10 mx-1"></div>

          {/* Language Toggle */}
          <LanguageToggle />

          {/* Theme Toggle */}
          <ThemeToggle />

          {/* Settings Button */}
          <Link
            href="/settings"
            title={t("settings")}
            className={`p-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-colors ${licenseStatus !== "ACTIVE" && licenseStatus !== "EXPIRED" ? "pointer-events-none opacity-50" : ""}`}
          >
            <Settings
              className={
                licenseStatus === "ACTIVE" || licenseStatus === "EXPIRED"
                  ? "text-muted-foreground hover:text-foreground"
                  : "text-muted-foreground/50"
              }
            />
          </Link>

          {/* Active User Display */}
          {currentUser && (
            <div
              className={`hidden lg:flex items-center gap-2 ${locale === "ar" ? "border-r" : "border-l"} border-border/50 dark:border-white/10 ${locale === "ar" ? "pr-3 mr-1" : "pl-3 ml-1"}`}
            >
              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                <Users className="w-4 h-4 text-primary" />
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] text-muted-foreground leading-tight uppercase font-bold tracking-wider">
                  {t("logged_in_as")}
                </span>
                <span className="text-xs font-bold text-foreground leading-tight truncate max-w-30">
                  {currentUser.name}
                </span>
              </div>
            </div>
          )}

          {/* Logout Button */}
          {currentUser && (
            <button
              onClick={() => setIsLogoutModalOpen(true)}
              title={t("logout")}
              className="p-2 hover:bg-red-500/10 text-muted-foreground hover:text-red-600 rounded-lg transition-colors group"
              aria-label={t("logout")}
            >
              <LogOut className="w-5 h-5 transition-colors" />
            </button>
          )}
        </div>
      </div>

      {/* Logout Confirmation Modal */}
      {isLogoutModalOpen &&
        mounted &&
        createPortal(
          <div
            className="fixed inset-0 z-9999 flex items-center justify-center bg-black/40 backdrop-blur-md animate-in fade-in duration-200"
            style={{ left: 0, top: 0, right: 0, bottom: 0 }}
          >
            <div className="bg-background dark:bg-gray-900 border border-border/50 dark:border-white/10 rounded-2xl p-6 shadow-2xl max-w-sm w-full mx-4 animate-in zoom-in-95 duration-200 relative">
              <h3 className="text-xl font-bold text-foreground mb-2">
                {t("logout_confirm_title")}
              </h3>
              <p className="text-sm text-muted-foreground mb-6">
                {t("logout_confirm_desc")}
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setIsLogoutModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-border/50 hover:bg-secondary/60 transition-colors font-medium text-foreground"
                >
                  {t("cancel")}
                </button>
                <button
                  onClick={() => {
                    setIsLogoutModalOpen(false);
                    logout();
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white transition-colors font-bold shadow-lg shadow-red-500/20"
                >
                  {t("logout_confirm_btn")}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
