"use client";

import { useRouter, usePathname } from "@/i18n/navigation";
import Icons from "@/components/Icons";
import { useTranslations, useLocale } from "next-intl";
import { useUser } from "../../contexts/UserContext";

// Parse JWT payload safely
function parseJwt(token) {
  try {
    const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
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
}

export default function SideMenu({
  isOperationLocked,
  isNavigationLocked,
  licenseToken,
  licenseStatus,
  isOpen = false,
  onClose = () => {},
}) {
  const t = useTranslations("Common");
  const st = useTranslations("Subscription");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const { can } = useUser();

  // Compute expiry data from JWT
  const jwtPayload = licenseToken ? parseJwt(licenseToken) : null;
  const expiresAt = jwtPayload?.expiresAt || null;
  const expDate = expiresAt ? new Date(expiresAt) : null;
  const now = new Date();
  const daysRemaining = expDate
    ? Math.ceil((expDate - now) / (1000 * 60 * 60 * 24))
    : null;
  const totalDays =
    jwtPayload?.plan === "yearly"
      ? 365
      : jwtPayload?.plan === "trial"
        ? 14
        : 30;
  const progressPct =
    daysRemaining !== null
      ? Math.max(0, Math.min(100, (daysRemaining / totalDays) * 100))
      : 0;
  const expiryLabel = expDate
    ? expDate.toLocaleDateString(locale === "ar" ? "ar-EG" : "en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : null;

  const progressColor =
    daysRemaining === null
      ? "bg-muted"
      : daysRemaining <= 3
        ? "bg-red-500"
        : daysRemaining <= 7
          ? "bg-amber-500"
          : daysRemaining <= 14
            ? "bg-yellow-400"
            : "bg-emerald-500";

  const statusColor =
    licenseStatus === "ACTIVE"
      ? "text-emerald-500"
      : licenseStatus === "EXPIRED"
        ? "text-red-500"
        : "text-amber-500";

  const rawMenuItems = [
    {
      icon: Icons.Home,
      label: t("home"),
      href: "/dashboard",
      locked: false,
      opLocked: false,
      resource: "dashboard",
    },
    { divider: true },
    {
      icon: Icons.Receipt,
      label: t("sales"),
      href: "/dashboard/sales",
      locked: isNavigationLocked,
      opLocked: isOperationLocked,
      resource: "sales",
    },
    {
      icon: Icons.CornerUpLeft,
      label: t("sales_return"),
      href: "/dashboard/sales/return",
      locked: isNavigationLocked,
      opLocked: isOperationLocked,
      resource: "sales",
    },
    {
      icon: Icons.ShoppingCart,
      label: t("purchases"),
      href: "/dashboard/purchases",
      locked: isNavigationLocked,
      opLocked: isOperationLocked,
      resource: "purchases",
    },
    {
      icon: Icons.CornerUpRight,
      label: t("purchases_return"),
      href: "/dashboard/purchases/return",
      locked: isNavigationLocked,
      opLocked: isOperationLocked,
      resource: "purchases",
    },
    {
      icon: Icons.Package,
      label: t("items"),
      href: "/items",
      locked: isNavigationLocked,
      opLocked: isOperationLocked,
      resource: "items",
    },
    {
      icon: Icons.Truck,
      label: t("stock_transfer"),
      href: "/inventory/transfer",
      locked: isNavigationLocked,
      opLocked: isOperationLocked,
      resource: "locations",
    },
    {
      icon: Icons.ClipboardList,
      label: t("reconciliation"),
      href: "/inventory/reconciliation",
      locked: isNavigationLocked,
      opLocked: isOperationLocked,
      resource: "locations",
    },
    { divider: true },
    {
      icon: Icons.MapPin,
      label: t("locations"),
      href: "/locations",
      locked: isNavigationLocked,
      opLocked: isOperationLocked,
      resource: "locations",
    },
    {
      icon: Icons.Users,
      label: t("customers"),
      href: "/customers",
      locked: isNavigationLocked,
      opLocked: isOperationLocked,
      resource: "customers",
    },
    {
      icon: Icons.Factory,
      label: t("suppliers"),
      href: "/suppliers",
      locked: isNavigationLocked,
      opLocked: isOperationLocked,
      resource: "suppliers",
    },
    { divider: true },
    {
      icon: Icons.Wallet,
      label: t("treasury"),
      href: "/treasury",
      locked: isNavigationLocked,
      opLocked: isOperationLocked,
      resource: "treasury",
    },
    {
      icon: Icons.Receipt,
      label: t("expenses"),
      href: "/expenses",
      locked: isNavigationLocked,
      opLocked: isOperationLocked,
      resource: "expenses",
    },
    {
      icon: Icons.BarChart3,
      label: t("profit_report"),
      href: "/dashboard/reports/profit",
      locked: isNavigationLocked,
      opLocked: isOperationLocked,
      resource: "reports",
    },
    { divider: true },
    {
      icon: Icons.Settings,
      label: t("settings"),
      href: "/settings",
      locked: false,
      opLocked: false,
      resource: "settings",
    },
  ];

  // Filter items based on permissions and clean up dividers
  const menuItems = rawMenuItems.reduce((acc, item) => {
    if (item.divider) {
      // Only add divider if there are items before it and the last item isn't a divider
      if (acc.length > 0 && !acc[acc.length - 1].divider) {
        acc.push(item);
      }
    } else if (can(item.resource, "view")) {
      acc.push(item);
    }
    return acc;
  }, []);

  // Remove trailing divider if any
  if (menuItems.length > 0 && menuItems[menuItems.length - 1].divider) {
    menuItems.pop();
  }

  const handleNavigation = (href) => {
    if (href) {
      router.push(href);
      onClose();
    }
  };

  const isActive = (href) => {
    return pathname === href;
  };

  const LockIcon = Icons.Lock;

  return (
    <aside
      className={`
            w-64 bg-secondary/30 dark:bg-black/20 border-e border-border/50 dark:border-white/10 flex flex-col overflow-y-auto
            transition-all duration-300 ease-in-out
            fixed z-40 top-[60px] h-[calc(100vh-60px)]
            ${locale === "ar" ? "right-0" : "left-0"}
            ${isOpen ? "translate-x-0" : locale === "ar" ? "translate-x-full" : "-translate-x-full"}
            md:relative md:top-auto md:h-auto md:translate-x-0 md:z-auto md:min-h-[calc(100vh-60px)] md:overflow-y-auto
        `}
    >
      <nav className="p-4 space-y-1 flex-1">
        {menuItems.map((item, index) => {
          if (item.divider) {
            return (
              <div
                key={index}
                className="border-t border-border/50 dark:border-white/10 my-2"
              />
            );
          }

          const Icon = item.icon;
          const active = isActive(item.href);

          return (
            <button
              key={index}
              onClick={() => !item.locked && handleNavigation(item.href)}
              disabled={item.opLocked}
              className={`
                                w-full flex items-center gap-3 px-4 py-3 rounded-lg text-start transition-all
                                ${
                                  active
                                    ? "bg-primary/20 text-primary border border-primary/30"
                                    : item.locked
                                      ? "text-muted-foreground/40 cursor-not-allowed opacity-50"
                                      : item.opLocked
                                        ? "text-muted-foreground/70 hover:bg-secondary/80 dark:hover:bg-white/5 hover:text-foreground"
                                        : "text-muted-foreground hover:bg-secondary/80 dark:hover:bg-white/5 hover:text-foreground"
                                }
                            `}
            >
              <Icon
                className={`shrink-0 ${item.opLocked && !item.locked ? "opacity-70" : ""}`}
                size={20}
              />
              <span className="text-sm font-medium flex-1">{item.label}</span>
              {item.opLocked && !item.locked && (
                <LockIcon className="text-muted-foreground/40" size={14} />
              )}
              {item.locked && (
                <LockIcon className="text-red-500/30" size={14} />
              )}
            </button>
          );
        })}
      </nav>

      {/* License Expiry Card */}
      {expiryLabel && (
        <div className="p-3 m-3 rounded-xl border border-border/60 dark:border-white/10 bg-background/60 dark:bg-white/3 space-y-2.5">
          {/* Header Row */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Icons.CreditCard className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                {st("status")}
              </span>
            </div>
            <span className={`text-[10px] font-black uppercase ${statusColor}`}>
              {licenseStatus === "ACTIVE"
                ? t("active_license")
                : licenseStatus === "EXPIRED"
                  ? t("expired_license")
                  : t("pending_approval")}
            </span>
          </div>

          {/* Expiry Date */}
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-muted-foreground">
              {st("expires_on")}
            </span>
            <span className="text-[11px] font-bold text-foreground" dir="ltr">
              {expiryLabel}
            </span>
          </div>

          {/* Progress Bar */}
          <div className="space-y-1">
            <div className="w-full h-1.5 bg-border/40 dark:bg-white/10 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-700 ${progressColor}`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-[10px] text-muted-foreground/70 text-end">
              {daysRemaining !== null && daysRemaining > 0
                ? `${daysRemaining} ${t("day_unit")} ${st("days_remaining")}`
                : t("expired_license")}
            </p>
          </div>
        </div>
      )}
    </aside>
  );
}
