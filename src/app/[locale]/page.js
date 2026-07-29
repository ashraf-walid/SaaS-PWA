"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations, useLocale } from "next-intl";
import { useUser } from "@/app/contexts/UserContext";
import {
  validateEmail,
  validatePhone,
  validateName,
} from "@/app/utils/validation";
import Icons from "@/components/Icons";
import { ThemeToggle } from "@/components/ThemeToggle";
import LanguageToggle from "@/components/LanguageToggle";

export default function InitializationPage() {
  const ct = useTranslations("Common");
  const t = useTranslations("Onboarding");
  const locale = useLocale();
  const router = useRouter();
  const { checkBootstrap } = useUser();

  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [preloading, setPreloading] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [error, setError] = useState(null); // error now stores {title, message, type}
  const [cachingComplete, setCachingComplete] = useState(false);

  // Listen for PWA installation prompt
  useEffect(() => {
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
    };
  }, []);

  // Auto-hide error logic
  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => {
        setError(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  const showError = (message, title = null) => {
    setError({
      title: title || t("important_note"),
      message: message,
      type: "error",
    });
  };

  const handleInstallApp = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      console.log("✅ User accepted the install prompt");
    }
    setDeferredPrompt(null);
  };

  // Demo Mode: one-click access for recruiters using a Trial account
  const handleDemoMode = async () => {
    setDemoLoading(true);
    setError(null);

    const demoData = {
      businessName: "شركة العرض التجريبي",
      ownerName: "مدير النظام",
      email: `demo${Date.now()}@recruiter.demo`,
      phone: `010${Math.floor(10000000 + Math.random() * 89999999)}`,
      plan: "trial",
      currency: "EGP",
    };

    const initializationData = {
      businessData: demoData,
      status: "PENDING_APPROVAL",
      createdAt: new Date().toISOString(),
    };

    try {
      const response = await fetch("/api/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(initializationData),
      });

      const result = await response.json();

      if (!response.ok || !result.licenseToken) {
        setError({ title: "خطأ", message: result.message || "فشل تفعيل الوضع التجريبي", type: "error" });
        setDemoLoading(false);
        return;
      }

      const baseConfig = {
        businessData: result.data.businessData,
        createdAt: result.data.createdAt || new Date().toISOString(),
        deviceId: result.data.deviceId,
        licenseToken: result.licenseToken,
        status: "ACTIVE",
      };

      const { createSecureConfig } = await import("@/app/utils/security");
      const secureConfig = await createSecureConfig(baseConfig);
      const { saveConfig } = await import("@/app/utils/db");
      await saveConfig(secureConfig);

      if (checkBootstrap) await checkBootstrap();
      localStorage.setItem("app_session", "active");

      setPreloading(true);
      sessionStorage.setItem("precached_session", "true");
      const { triggerPrecaching } = await import("@/app/utils/precache");
      await triggerPrecaching(router, locale);
      setCachingComplete(true);
    } catch (err) {
      setError({ title: "خطأ", message: err.message || "حدث خطأ غير متوقع", type: "error" });
      setDemoLoading(false);
    }
  };

  // Centralized redirection logic
  useEffect(() => {
    if (!preloading || !cachingComplete) return;

    // If no prompt, redirect faster. If prompt exists, give user time to see it.
    // We reduced the PWA delay to 7s and ensured it ALWAYS redirects.
    const delay = deferredPrompt ? 7000 : 2000;

    const timer = setTimeout(() => {
      router.replace("/dashboard");
    }, delay);

    return () => clearTimeout(timer);
  }, [preloading, deferredPrompt, router, cachingComplete]);

  const version = process.env.NEXT_PUBLIC_APP_VERSION || "1.0.0";

  // Check for existing session on mount
  useEffect(() => {
    const checkSession = async () => {
      const sessionFlag = localStorage.getItem("app_session");
      if (sessionFlag) {
        try {
          // Check IndexedDB for actual data
          const { getConfig } = await import("@/app/utils/db");
          const config = await getConfig();

          if (config && config.deviceId) {
            // Session exists, redirect based on status
            if (config.status === "ACTIVE" || config.status === "EXPIRED") {
              // Trigger Pre-caching with UI feedback
              setPreloading(true);
              sessionStorage.setItem("precached_session", "true"); // Set flag BEFORE to prevent double-trigger in DashboardLayout
              const { triggerPrecaching } =
                await import("@/app/utils/precache");
              await triggerPrecaching(router, locale);
              setCachingComplete(true);
            } else {
              router.replace("/waiting-approval");
            }
          } else {
            // Session flag exists but no data, clear it
            localStorage.removeItem("app_session");
          }
        } catch (e) {
          console.error("Error checking session:", e);
          localStorage.removeItem("app_session");
        }
      }
    };

    checkSession();
  }, [router]);

  const [formData, setFormData] = useState({
    businessName: "",
    currency: "EGP",
    ownerName: "",
    email: "",
    phone: "",
    plan: "monthly",
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePlanSelect = (plan) => {
    setFormData((prev) => ({ ...prev, plan }));
  };

  const [showRestore, setShowRestore] = useState(false);
  const [restoreData, setRestoreData] = useState({
    email: "",
    phone: "",
    password: "",
  });

  const isStepValid = () => {
    if (currentStep === 1) return validateName(formData.businessName);
    if (currentStep === 2) {
      return (
        validateName(formData.ownerName) &&
        validateEmail(formData.email) &&
        validatePhone(formData.phone)
      );
    }
    if (currentStep === 3) return !!formData.plan;
    if (currentStep === 4) return !!formData.confirmed;
    return false;
  };

  const nextStep = () => {
    if (isStepValid()) {
      setCurrentStep((prev) => Math.min(prev + 1, 4));
    }
  };

  const prevStep = () => setCurrentStep((prev) => Math.max(prev - 1, 1));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (isStepValid()) {
      setLoading(true);

      const initializationData = {
        businessData: { ...formData },
        status: "PENDING_APPROVAL",
        createdAt: new Date().toISOString(),
      };

      try {
        const response = await fetch("/api/init", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(initializationData),
        });

        const result = await response.json();

        if (!response.ok) {
          // Handle specific error codes or use the server message
          const errorMessage = result.message || ct("errors.general_desc");
          showError(errorMessage, ct("errors.general_title"));
          setLoading(false);
          return;
        }

        // 1. Success (Restored OR Auto-Activated Trial)
        if (result.licenseToken) {
          console.log(
            result.restored
              ? "Welcome back! Restoring active session..."
              : "Trial auto-activated! Redirecting...",
          );

          const baseConfig = {
            businessData: result.data.businessData,
            createdAt: result.data.createdAt || new Date().toISOString(),
            deviceId: result.data.deviceId,
            licenseToken: result.licenseToken,
            status: "ACTIVE",
          };

          // Secure and Save to IndexedDB (source of truth)
          const { createSecureConfig } = await import("@/app/utils/security");
          const secureConfig = await createSecureConfig(baseConfig);

          const { saveConfig } = await import("@/app/utils/db");
          await saveConfig(secureConfig);

          // Force UserContext to re-check for bootstrap now that config is ACTIVE
          if (checkBootstrap) await checkBootstrap();

          // Set lightweight session flag
          localStorage.setItem("app_session", "active");

          // Precache and Feedback
          setPreloading(true);
          sessionStorage.setItem("precached_session", "true"); // Set flag BEFORE to prevent double-trigger in DashboardLayout
          const { triggerPrecaching } = await import("@/app/utils/precache");
          await triggerPrecaching(router, locale);
          setCachingComplete(true);
          return;
        }

        // 2. New Registration (Pending Approval)
        // Save to IndexedDB only (source of truth)
        const finalData = {
          id: "config",
          ...initializationData,
          deviceId: result.data.deviceId,
        };

        const { saveConfig } = await import("@/app/utils/db");
        await saveConfig(finalData);

        // Set lightweight session flag for pending approval
        localStorage.setItem("app_session", "pending");
        console.log("Initialization Complete (Pending):", finalData);

        // Redirect
        router.replace("/waiting-approval");
        sessionStorage.setItem("precached_session", "true"); // Set flag BEFORE to prevent double-trigger in DashboardLayout
        const { triggerPrecaching } = await import("@/app/utils/precache");
        await triggerPrecaching(router, locale);
        setCachingComplete(true);
      } catch (err) {
        console.error("Submission Error:", err);
        showError(
          err.message || ct("errors.general_desc"),
          ct("errors.general_title"),
        );
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div
      className="min-h-screen w-full bg-background text-foreground flex items-center justify-center p-4 sm:p-8 transition-colors duration-500"
      dir={locale === "ar" ? "rtl" : "ltr"}
    >
      {/* Background Ambience */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] right-[20%] w-60 h-60 sm:w-125 sm:h-125 bg-primary/10 rounded-full blur-[120px] mix-blend-screen" />
        <div className="absolute bottom-[-10%] left-[20%] w-48 h-48 sm:w-100 sm:h-100 bg-blue-600/10 rounded-full blur-[100px] mix-blend-screen" />
      </div>

      <div className="relative w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-8 z-10">
        <button
          onClick={() => setShowRestore(true)}
          className="mb-10 text-sm text-muted-foreground hover:text-primary transition-colors underline decoration-dotted underline-offset-4 sm:hidden"
        >
          {t("already_have_account")}
        </button>
        {/* Progress & Info Panel */}
        <div
          className={`lg:col-span-4 flex flex-col justify-between space-y-4 sm:space-y-8 animate-fade-in ${locale === "ar" ? "order-1" : "order-1"}`}
        >
          <div>
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight mb-2 bg-gradient-to-r from-foreground to-muted-foreground bg-clip-text text-transparent">
              {t("welcome")}
            </h1>
            <p className="text-muted-foreground leading-relaxed text-base sm:text-lg">
              {t("description")}
            </p>
          </div>

          {/* Stepper */}
          <div className="space-y-4 sm:space-y-6 max-sm:hidden">
            <StepIndicator
              step={1}
              current={currentStep}
              icon={Icons.Building}
              title={t("step_business")}
              subtitle={t("step_business_subtitle")}
              locale={locale}
            />
            <div
              className={`w-0.5 h-8 ${locale === "ar" ? "mr-3 sm:mr-6" : "ml-3 sm:ml-6"} transition-colors duration-500 ${currentStep > 1 ? "bg-primary" : "bg-border"}`}
            />
            <StepIndicator
              step={2}
              current={currentStep}
              icon={Icons.User}
              title={t("step_owner")}
              subtitle={t("step_owner_subtitle")}
              locale={locale}
            />
            <div
              className={`w-0.5 h-8 ${locale === "ar" ? "mr-3 sm:mr-6" : "ml-3 sm:ml-6"} transition-colors duration-500 ${currentStep > 2 ? "bg-primary" : "bg-border"}`}
            />
            <StepIndicator
              step={3}
              current={currentStep}
              icon={Icons.CreditCard}
              title={t("step_plan")}
              subtitle={t("step_plan_subtitle")}
              locale={locale}
            />
            <div
              className={`w-0.5 h-8 ${locale === "ar" ? "mr-3 sm:mr-6" : "ml-3 sm:ml-6"} transition-colors duration-500 ${currentStep > 3 ? "bg-primary" : "bg-border"}`}
            />
            <StepIndicator
              step={4}
              current={currentStep}
              icon={Icons.FileText}
              title={t("step_review")}
              subtitle={t("step_review_subtitle")}
              locale={locale}
            />
          </div>

          {/* Demo Mode Banner — for recruiters */}
          <div className="mt-auto pt-4 sm:pt-6 border border-amber-500/30 rounded-2xl p-4 bg-amber-500/5">
            <div className="flex items-start gap-2 mb-3">
              <span className="text-amber-400 text-lg leading-none">👋</span>
              <div>
                <p className="text-sm font-bold text-amber-400">
                  {locale === "ar" ? "لمسئول التوظيف" : "For Recruiters"}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {locale === "ar"
                    ? "ادخل للنظام فوراً بضغطة واحدة — تسجيل تجريبي مجاني فوري"
                    : "Get instant access with one click — free trial, no form needed"}
                </p>
              </div>
            </div>
            <button
              id="demo-mode-onboarding-btn"
              type="button"
              onClick={handleDemoMode}
              disabled={demoLoading || loading}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-sm transition-all active:scale-95 shadow-lg shadow-amber-500/30 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {demoLoading ? (
                <div className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 0 1 0 1.971l-11.54 6.347a1.125 1.125 0 0 1-1.667-.985V5.653Z" />
                </svg>
              )}
              {locale === "ar" ? "تشغيل وضع العرض التجريبي" : "Launch Demo Mode"}
            </button>
          </div>

          <div className="hidden lg:block text-xs text-muted-foreground">
            <p>{t("footer_offline")}</p>
            <p className="mt-1">
              {t("footer_version")}: {version}
            </p>
          </div>
        </div>

        {/* Form Panel */}
        <div
          className={`lg:col-span-8 ${locale === "ar" ? "order-2" : "order-2"} relative`}
        >
          {/* Header Actions */}
          <div
            className={`absolute -top-2 w-full flex flex-wrap items-center justify-between gap-2 p-2 sm:p-4 z-20`}
          >
            <div className="flex items-center gap-3">
              <ThemeToggle />
              <LanguageToggle />
              {/* Mobile demo button */}
              <button
                id="demo-mode-mobile-btn"
                type="button"
                onClick={handleDemoMode}
                disabled={demoLoading || loading}
                className="sm:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs transition-all active:scale-95 disabled:opacity-60"
              >
                {demoLoading ? (
                  <div className="w-3 h-3 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 0 1 0 1.971l-11.54 6.347a1.125 1.125 0 0 1-1.667-.985V5.653Z" />
                  </svg>
                )}
                {locale === "ar" ? "تجريبي" : "Demo"}
              </button>
            </div>
            <button
              onClick={() => setShowRestore(true)}
              className="text-xs sm:text-sm text-muted-foreground hover:text-primary transition-colors underline decoration-dotted underline-offset-4 max-sm:hidden"
            >
              {t("already_have_account")}
            </button>
          </div>

          <div className="bg-card border border-border p-4 sm:pt-8 sm:px-6 md:pt-14 md:px-8 pt-10 sm:pt-14 rounded-2xl min-h-[350px] sm:min-h-125 flex flex-col justify-between animate-fade-in delay-100 shadow-xl">
            <form onSubmit={handleSubmit} className="flex-1 flex flex-col">
              <div className="mb-6 sm:mb-8 flex justify-between items-center border-b border-border pb-4">
                <h2 className="text-xl sm:text-2xl font-bold text-foreground">
                  {currentStep === 1 && t("business_data_title")}
                  {currentStep === 2 && t("owner_info_title")}
                  {currentStep === 3 && t("plan_selection_title")}
                  {currentStep === 4 && t("review_data_title")}
                </h2>
                <span className="text-sm text-muted-foreground font-medium whitespace-nowrap">
                  {t("step_label", { current: currentStep })}
                </span>
              </div>

              <div className="flex-1 space-y-6">
                {/* Step 1: Business */}
                {currentStep === 1 && (
                  <div className="space-y-5 animate-fade-in">
                    <div>
                      <label className="label-text">
                        {t("business_name_label")}
                      </label>
                      <input
                        type="text"
                        name="businessName"
                        placeholder={t("business_name_placeholder")}
                        className={`input-field ${locale === "ar" ? "text-right" : "text-left"}`}
                        value={formData.businessName}
                        onChange={handleChange}
                        autoFocus
                      />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div>
                        <label className="label-text">
                          {t("currency_label")}
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            value={t("currency_egp_full")}
                            disabled
                            className="input-field text-muted-foreground bg-secondary/50 cursor-not-allowed border-border"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Step 2: Owner */}
                {currentStep === 2 && (
                  <div className="space-y-5 animate-fade-in">
                    <div>
                      <label className="label-text">
                        {t("full_name_label")}
                      </label>
                      <input
                        type="text"
                        name="ownerName"
                        placeholder={t("full_name_placeholder")}
                        className={`input-field ${locale === "ar" ? "text-right" : "text-left"}`}
                        value={formData.ownerName}
                        onChange={handleChange}
                        autoFocus
                      />
                    </div>
                    <div>
                      <label className="label-text">{t("email_label")}</label>
                      <input
                        type="email"
                        name="email"
                        placeholder="ahmed@example.com"
                        className={`input-field ${locale === "ar" ? "text-right" : "text-left"}`}
                        dir="ltr"
                        value={formData.email}
                        onChange={handleChange}
                      />
                      <p
                        className={`text-xs text-gray-500 mt-1 ${locale === "ar" ? "mr-1 text-right" : "ml-1 text-left"}`}
                      >
                        {t("email_hint")}
                      </p>
                    </div>
                    <div>
                      <label className="label-text">{t("phone_label")}</label>
                      <input
                        type="tel"
                        name="phone"
                        placeholder="01000000000"
                        className={`input-field ${locale === "ar" ? "text-right" : "text-left"}`}
                        dir="ltr"
                        value={formData.phone}
                        onChange={handleChange}
                      />
                    </div>
                  </div>
                )}

                {/* Step 3: Plan */}
                {currentStep === 3 && (
                  <div className="space-y-4 animate-fade-in">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <PlanCard
                        id="monthly"
                        title={t("plan_monthly")}
                        price={`699 ${ct("currency_egp")}`}
                        period={t("plan_period_month")}
                        selected={formData.plan === "monthly"}
                        onClick={() => handlePlanSelect("monthly")}
                      />
                      <PlanCard
                        id="yearly"
                        title={t("plan_yearly")}
                        price={`6999 ${ct("currency_egp")}`}
                        period={t("plan_period_year")}
                        badge={t("plan_badge_save")}
                        selected={formData.plan === "yearly"}
                        onClick={() => handlePlanSelect("yearly")}
                      />
                    </div>
                    <PlanCard
                      id="trial"
                      title={t("plan_trial")}
                      price={t("plan_free")}
                      period={t("plan_period_trial")}
                      selected={formData.plan === "trial"}
                      onClick={() => handlePlanSelect("trial")}
                    />

                    <p className="text-sm text-muted-foreground text-center mt-6 bg-yellow-500/10 border border-yellow-500/20 p-3 rounded-lg">
                      <span className="block font-bold text-yellow-500 mb-1">
                        {t("important_note")}
                      </span>
                      {t("approval_notice")}
                    </p>
                  </div>
                )}

                {/* Step 4: Review */}
                {currentStep === 4 && (
                  <div className="space-y-4 sm:space-y-6 animate-fade-in">
                    <div className="bg-secondary/20 p-4 rounded-xl border border-border space-y-3">
                      <h3 className="text-lg font-bold text-primary border-b border-border pb-2 mb-2">
                        {t("business_info_section")}
                      </h3>
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground text-sm sm:text-base">
                          {t("business_name_label")}:
                        </span>
                        <span className="font-medium text-sm sm:text-base text-right">
                          {formData.businessName}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground text-sm sm:text-base">
                          {t("currency_label")}:
                        </span>
                        <span className="font-medium text-foreground text-sm sm:text-base">
                          {t("currency_egp_full")}
                        </span>
                      </div>
                    </div>

                    <div className="bg-secondary/20 p-4 rounded-xl border border-border space-y-3">
                      <h3 className="text-lg font-bold text-primary border-b border-border pb-2 mb-2">
                        {t("owner_info_section")}
                      </h3>
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground text-sm sm:text-base">
                          {t("full_name_label")}:
                        </span>
                        <span className="font-medium text-foreground text-sm sm:text-base text-right">
                          {formData.ownerName}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground text-sm sm:text-base">
                          {t("email_label")}:
                        </span>
                        <span
                          className="font-medium text-foreground text-sm sm:text-base"
                          dir="ltr"
                        >
                          {formData.email}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground text-sm sm:text-base">
                          {t("phone_label")}:
                        </span>
                        <span
                          className="font-medium text-foreground text-sm sm:text-base"
                          dir="ltr"
                        >
                          {formData.phone}
                        </span>
                      </div>
                    </div>

                    <div className="bg-secondary/20 p-4 rounded-xl border border-border space-y-3">
                      <h3 className="text-lg font-bold text-primary border-b border-border pb-2 mb-2">
                        {t("plan_section")}
                      </h3>
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground text-sm sm:text-base">
                          {t("plan_section")}:
                        </span>
                        <span className="font-medium text-foreground text-sm sm:text-base">
                          {formData.plan === "monthly" && t("plan_monthly")}
                          {formData.plan === "yearly" && t("plan_yearly")}
                          {formData.plan === "trial" && t("plan_trial")}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 bg-blue-500/10 border border-blue-500/20 p-4 rounded-xl mt-4">
                      <div className="relative flex items-center">
                        <input
                          type="checkbox"
                          id="confirm-checkbox"
                          checked={formData.confirmed || false}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              confirmed: e.target.checked,
                            }))
                          }
                          className="peer h-5 w-5 cursor-pointer appearance-none rounded-md border border-blue-500/50 bg-secondary checked:bg-blue-500 transition-all"
                        />
                        <svg
                          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white opacity-0 peer-checked:opacity-100 transition-opacity"
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                      </div>
                      <label
                        htmlFor="confirm-checkbox"
                        className="text-sm text-muted-foreground cursor-pointer select-none"
                      >
                        {t("confirm_statement")}
                      </label>
                    </div>
                  </div>
                )}
              </div>

              {/* Error Message */}
              {/* Space for inline error if needed, but we use Toast now */}

              {/* Navigation Buttons */}
              <div className="mt-6 sm:mt-8 flex justify-between gap-2 pt-4 sm:pt-6 border-t border-border">
                <button
                  type="button"
                  onClick={prevStep}
                  disabled={currentStep === 1 || loading}
                  className={`px-6 py-2.5 rounded-lg text-base font-medium transition-colors ${
                    currentStep === 1 || loading
                      ? "text-muted-foreground/50 cursor-not-allowed"
                      : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                  }`}
                >
                  {t("back_btn")}
                </button>

                {currentStep < 4 ? (
                  <button
                    type="button"
                    onClick={nextStep}
                    disabled={!isStepValid()}
                    className={`group flex items-center gap-2 px-8 py-2.5 rounded-lg text-base font-bold shadow-lg transition-all 
                      ${
                        !isStepValid()
                          ? "bg-secondary text-muted-foreground cursor-not-allowed shadow-none"
                          : "bg-primary hover:bg-primary/90 text-white shadow-primary/25 active:scale-95"
                      }`}
                  >
                    {t("next_btn")}
                    {locale === "ar" ? (
                      <Icons.ChevronLeft
                        className={`w-5 h-5 transition-transform ${isStepValid() ? "group-hover:-translate-x-1" : ""}`}
                      />
                    ) : (
                      <Icons.ChevronRight
                        className={`w-5 h-5 transition-transform ${isStepValid() ? "group-hover:translate-x-1" : ""}`}
                      />
                    )}
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!isStepValid() || loading}
                    className={`group flex items-center gap-2 px-8 py-2.5 rounded-lg text-base font-bold cursor-pointer shadow-lg transition-all
                      ${
                        !isStepValid() || loading
                          ? "bg-secondary text-muted-foreground cursor-not-allowed shadow-none"
                          : "bg-primary text-white hover:bg-primary/90 shadow-primary/20 active:scale-95"
                      }`}
                  >
                    {loading ? t("sending_btn") : t("finish_btn")}
                    {!loading && <Icons.Check className="w-5 h-5" />}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Restore Modal */}
      {showRestore && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
          dir={locale === "ar" ? "rtl" : "ltr"}
        >
          <div className="glass-panel w-full max-w-md p-5 sm:p-8 rounded-2xl border border-border/50 dark:border-white/10 shadow-2xl relative">
            <button
              onClick={() => setShowRestore(false)}
              className={`absolute top-4 ${locale === "ar" ? "right-4" : "left-4"} text-muted-foreground hover:text-foreground`}
            >
              <Icons.X />
            </button>

            <h2 className="text-xl sm:text-2xl font-bold text-foreground mb-2 text-center">
              {t("restore_modal_title")}
            </h2>
            <p className="text-muted-foreground text-center mb-6 text-sm">
              {t("restore_modal_desc")}
            </p>

            <div className="space-y-4">
              <div>
                <label className="label-text">{t("email_label")}</label>
                <input
                  type="email"
                  placeholder="ahmed@example.com"
                  className={`input-field ${locale === "ar" ? "text-right" : "text-left"}`}
                  dir="ltr"
                  value={restoreData.email}
                  onChange={(e) =>
                    setRestoreData((prev) => ({
                      ...prev,
                      email: e.target.value,
                    }))
                  }
                />
              </div>
              <div>
                <label className="label-text">{t("phone_label")}</label>
                <input
                  type="tel"
                  placeholder="01234567890"
                  className={`input-field ${locale === "ar" ? "text-right" : "text-left"}`}
                  dir="ltr"
                  value={restoreData.phone}
                  onChange={(e) =>
                    setRestoreData((prev) => ({
                      ...prev,
                      phone: e.target.value,
                    }))
                  }
                />
              </div>

              <div>
                <label className="label-text">
                  {t("restore_password_label")}
                </label>
                <input
                  type="text"
                  placeholder="XXXXXXXX"
                  className="input-field text-center font-mono tracking-widest uppercase"
                  dir="ltr"
                  value={restoreData.password || ""}
                  onChange={(e) =>
                    setRestoreData((prev) => ({
                      ...prev,
                      password: e.target.value.toUpperCase(),
                    }))
                  }
                />
              </div>

              {error && (
                <p className="text-destructive text-xs text-center animate-shake">
                  {error.message}
                </p>
              )}

              <button
                onClick={async () => {
                  setLoading(true);
                  setError(null);
                  try {
                    const response = await fetch("/api/init", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        businessData: {
                          email: restoreData.email,
                          phone: restoreData.phone,
                          restorePassword: restoreData.password,
                          businessName: "Restore",
                          ownerName: "Restore",
                          plan: "Restore",
                        },
                      }),
                    });

                    const result = await response.json();

                    if (result.restored && result.licenseToken) {
                      const baseConfig = {
                        businessData: result.data.businessData,
                        deviceId: result.data.deviceId,
                        licenseToken: result.licenseToken,
                        status: "ACTIVE",
                        id: "config",
                      };
                      const { createSecureConfig } =
                        await import("@/app/utils/security");
                      const secureConfig = await createSecureConfig(baseConfig);
                      const { saveConfig } = await import("@/app/utils/db");
                      await saveConfig(secureConfig);

                      // Force UserContext to re-check for bootstrap after restoration
                      if (checkBootstrap) await checkBootstrap();

                      localStorage.setItem("app_session", "active");
                      setPreloading(true);
                      setShowRestore(false);
                      const { triggerPrecaching } =
                        await import("@/app/utils/precache");
                      await triggerPrecaching(router, locale);
                      setCachingComplete(true);
                    } else {
                      if (!response.ok) {
                        showError(
                          result.message || t("restore_fail"),
                          t("important_note"),
                        );
                        return;
                      }
                      showError(t("restore_not_found"));
                    }
                  } catch (e) {
                    showError(t("restore_fail"));
                  } finally {
                    setLoading(false);
                  }
                }}
                disabled={
                  loading ||
                  !restoreData.email ||
                  !restoreData.phone ||
                  !restoreData.password
                }
                className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-primary/25 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? t("searching_btn") : t("restore_btn")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success & Final Redirection Overlay */}
      {preloading && cachingComplete && (
        <div
          className="fixed inset-0 z-100 flex items-center justify-center bg-black/90 backdrop-blur-md animate-fade-in"
          dir={locale === "ar" ? "rtl" : "ltr"}
        >
          <div className="flex flex-col items-center text-center space-y-6 max-w-sm px-6">
            <div className="w-24 h-24 bg-primary/20 rounded-full flex items-center justify-center animate-bounce">
              <Icons.Check className="w-12 h-12 text-primary" />
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl font-bold text-white">
                {t("login_success")}
              </h2>
              <p className="text-gray-400 text-sm leading-relaxed">
                {t("preparing_offline")}
                <span className="block mt-1">{t("wait_moments")}</span>
              </p>
            </div>

            <div className="w-full space-y-4">
              {deferredPrompt && (
                <div className="p-4 bg-primary/10 border border-primary/20 rounded-2xl animate-scale-in">
                  <p className="text-xs text-primary mb-3 font-bold">
                    {t("install_tip")}
                  </p>
                  <button
                    onClick={handleInstallApp}
                    className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-3 px-6 rounded-xl transition-all shadow-lg shadow-primary/20 flex items-center justify-center gap-2 active:scale-95"
                  >
                    <Icons.Download className="w-5 h-5" />
                    {t("install_btn")}
                  </button>
                </div>
              )}

              <button
                onClick={() => router.replace("/dashboard")}
                className="w-full text-xs text-gray-400 hover:text-primary transition-all py-2 border border-white/5 rounded-xl hover:bg-white/5 flex items-center justify-center gap-2"
              >
                {t("continue_to_dashboard")}
                {locale === "ar" ? (
                  <Icons.ChevronLeft className="w-4 h-4" />
                ) : (
                  <Icons.ChevronRight className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Premium Toast */}
      {error && (
        <div
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[200] w-[calc(100%-2rem)] max-w-md animate-in fade-in slide-in-from-bottom-5 duration-300"
          dir={locale === "ar" ? "rtl" : "ltr"}
        >
          <div className="glass-panel overflow-hidden rounded-2xl border border-red-500/20 shadow-2xl shadow-red-500/10 flex items-stretch">
            <div className="w-1.5 bg-red-500" />
            <div className="flex-1 p-4 bg-red-500/5 backdrop-blur-md flex items-start gap-3">
              <div className="p-2 rounded-full bg-red-500/10 text-red-500">
                <Icons.AlertCircle className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-foreground leading-none mb-1">
                  {error.title}
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {error.message}
                </p>
              </div>
              <button
                onClick={() => setError(null)}
                className="p-1 hover:bg-red-500/10 rounded-lg transition-colors text-muted-foreground"
              >
                <Icons.X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Sub-components

function StepIndicator({ step, current, icon: Icon, title, subtitle, locale }) {
  const isActive = current === step;
  const isCompleted = current > step;

  return (
    <div
      className={`flex items-center gap-2 sm:gap-4 transition-opacity duration-300 ${
        isActive || isCompleted ? "opacity-100" : "opacity-40"
      }`}
    >
      <div
        className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl border flex items-center justify-center transition-all duration-500 shadow-lg ${
          isCompleted
            ? "bg-primary border-primary text-white shadow-primary/20 scale-110"
            : isActive
              ? "bg-primary/10 border-primary text-primary shadow-primary/10 scale-110"
              : "bg-secondary/50 border-border text-muted-foreground"
        }`}
      >
        {isCompleted ? (
          <Icons.Check className="w-5 h-5 sm:w-6 sm:h-6" />
        ) : (
          <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
        )}
      </div>
      <div className="hidden sm:block">
        <p
          className={`text-sm font-bold tracking-tight ${isActive ? "text-primary" : "text-muted-foreground"}`}
        >
          {title}
        </p>
        <p className="text-xs text-gray-600 font-medium">{subtitle}</p>
      </div>
    </div>
  );
}

function PlanCard({ id, title, price, period, badge, selected, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative p-3 sm:p-5 rounded-2xl border transition-all duration-300 flex flex-col items-center gap-2 group overflow-hidden ${
        selected
          ? "bg-primary/10 border-primary shadow-lg shadow-primary/10"
          : "bg-secondary/20 dark:bg-white/5 border-border dark:border-white/10 hover:border-border/80 dark:hover:border-white/20 hover:bg-secondary/30 dark:hover:bg-white/[0.07]"
      }`}
    >
      {badge && (
        <span className="absolute top-0 right-0 bg-primary text-white text-[10px] font-bold px-3 py-1 rounded-bl-xl shadow-md">
          {badge}
        </span>
      )}
      <p
        className={`text-xs font-bold uppercase tracking-widest ${selected ? "text-primary" : "text-gray-500"}`}
      >
        {title}
      </p>
      <div className="flex items-baseline gap-1">
        <span className="text-lg sm:text-2xl font-black text-foreground">
          {price}
        </span>
        <span className="text-xs text-gray-500 font-medium">{period}</span>
      </div>
      <div
        className={`mt-2 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${selected ? "bg-primary border-primary" : "border-gray-700"}`}
      >
        {selected && <Icons.Check className="w-3.5 h-3.5 text-white" />}
      </div>
    </button>
  );
}
