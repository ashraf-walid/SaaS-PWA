"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from 'next-intl';
import { validateEmail, validatePhone, validateName } from "@/app/utils/validation";
import Icons from "@/components/Icons";

export default function InitializationPage() {
  const t = useTranslations('Common');
  const router = useRouter();

  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [preloading, setPreloading] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [error, setError] = useState("");

  // Listen for PWA installation prompt
  useEffect(() => {
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      console.log('✅ User accepted the install prompt');
    }
    setDeferredPrompt(null);
  };

  // Centralized redirection logic
  useEffect(() => {
    if (!preloading) return;

    // If no prompt, redirect faster. If prompt exists, give user time to see it.
    const delay = deferredPrompt ? 8000 : 2000;

    const timer = setTimeout(() => {
      // Only auto-redirect if the prompt wasn't accepted/dismissed 
      // or if it was never there to begin with.
      if (!deferredPrompt) {
        router.replace("/dashboard");
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [preloading, deferredPrompt, router]);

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
            if (config.status === "ACTIVE") {
              // Trigger Pre-caching with UI feedback
              setPreloading(true);
              const { triggerPrecaching } = await import("@/app/utils/precache");
              await triggerPrecaching();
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
  const [restoreData, setRestoreData] = useState({ email: "", phone: "" });

  const isStepValid = () => {
    if (currentStep === 1) return validateName(formData.businessName);
    if (currentStep === 2) {
      return (
        validateName(formData.ownerName) &&
        validateEmail(formData.email) &&
        validatePhone(formData.phone)
      );
    }
    if (currentStep === 3) return formData.plan;
    if (currentStep === 4) return formData.confirmed;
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
    setError("");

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
          throw new Error(result.message || "فشل في إرسال الطلب");
        }

        // Case 1: Restored License (Smart Restore)
        if (result.restored && result.licenseToken) {
          console.log("Welcome back! Restoring active session...");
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

          // Set lightweight session flag
          localStorage.setItem("app_session", "active");

          // Precache and Feedback
          setPreloading(true);
          const { triggerPrecaching } = await import("./utils/precache");
          await triggerPrecaching();
          return;
        }

        // Case 2: New Registration
        // Save to IndexedDB only (source of truth)
        const finalData = {
          id: 'config',
          ...initializationData,
          deviceId: result.data.deviceId,
        };

        const { saveConfig } = await import("./utils/db");
        await saveConfig(finalData);

        // Set lightweight session flag for pending approval
        localStorage.setItem("app_session", "pending");
        console.log("Initialization Complete:", finalData);

        // Redirect
        setTimeout(() => {
          router.replace("/waiting-approval");
        }, 2000);
      } catch (err) {
        console.error("Submission Error:", err);
        setError(err.message || "حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.");
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div
      className="min-h-screen w-full bg-[radial-gradient(ellipse_at_top,var(--tw-gradient-stops))] from-gray-900 via-[#0a0a0a] to-black text-white flex items-center justify-center p-4 sm:p-8"
      dir="rtl"
    >
      {/* Background Ambience */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] right-[20%] w-125 h-125 bg-primary/20 rounded-full blur-[120px] mix-blend-screen" />
        <div className="absolute bottom-[-10%] left-[20%] w-100 h-100 bg-blue-600/10 rounded-full blur-[100px] mix-blend-screen" />
      </div>

      <div className="relative w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-8 z-10">
        {/* Right Panel (now visual left in code but right in RTL screen): Progress & Info */}
        <div className="lg:col-span-4 flex flex-col justify-between space-y-8 animate-fade-in order-1 lg:order-1">
          <div>
            <h1 className="text-4xl font-bold tracking-tight mb-2 bg-linear-to-l from-white to-gray-400 bg-clip-text text-transparent">
              أهلاً بك
            </h1>
            <p className="text-gray-400 leading-relaxed text-lg">
              لنقم بإعداد مساحة العمل الخاصة بنشاطك التجاري. هذا الإعداد يربط
              جهازك بقاعدة البيانات المحلية الآمنة.
            </p>
          </div>

          {/* Stepper */}
          <div className="space-y-6">
            <StepIndicator
              step={1}
              current={currentStep}
              icon={Icons.Building}
              title="نشاط العمل"
              subtitle="هوية الشركة"
            />
            <div
              className={`w-0.5 h-8 mr-6 transition-colors duration-500 ${currentStep > 1 ? "bg-primary" : "bg-gray-800"
                }`}
            />
            <StepIndicator
              step={2}
              current={currentStep}
              icon={Icons.User}
              title="بيانات المالك"
              subtitle="المسؤول عن الترخيص"
            />
            <div
              className={`w-0.5 h-8 mr-6 transition-colors duration-500 ${currentStep > 2 ? "bg-primary" : "bg-gray-800"
                }`}
            />
            <StepIndicator
              step={3}
              current={currentStep}
              icon={Icons.CreditCard}
              title="خطة الاشتراك"
              subtitle="اختر الباقة المناسبة"
            />
            <div
              className={`w-0.5 h-8 mr-6 transition-colors duration-500 ${currentStep > 3 ? "bg-primary" : "bg-gray-800"
                }`}
            />
            <StepIndicator
              step={4}
              current={currentStep}
              icon={Icons.FileText}
              title="مراجعة البيانات"
              subtitle="تأكيد الطلب"
            />
          </div>

          <div className="hidden lg:block text-xs text-gray-600">
            <p>بنية تحتية آمنة تعمل بدون إنترنت</p>
            <p className="mt-1">إصدار 1.0.0 Stable</p>
          </div>
        </div>

        {/* Left Panel: Form Fields */}
        <div className="lg:col-span-8 order-2 lg:order-2 relative">
          {/* Restore Link */}
          <div className="absolute top-0 left-0 p-4 z-20">
            <button
              onClick={() => setShowRestore(true)}
              className="text-sm text-gray-400 hover:text-white transition-colors underline decoration-dotted underline-offset-4"
            >
              هل لديك حساب بالفعل؟ استعادة الاشتراك
            </button>
          </div>

          <div className="glass-panel p-6 sm:p-10 rounded-2xl min-h-[500px] flex flex-col justify-between animate-fade-in delay-100">
            <form onSubmit={handleSubmit} className="flex-1 flex flex-col">
              <div className="mb-8 flex justify-between items-center border-b border-white/5 pb-4">
                <h2 className="text-2xl font-bold text-white">
                  {currentStep === 1 && "بيانات النشاط التجاري"}
                  {currentStep === 2 && "معلومات المالك"}
                  {currentStep === 3 && "اختيار الخطة"}
                  {currentStep === 4 && "مراجعة البيانات"}
                </h2>
                <span className="text-sm text-gray-500 font-medium">
                  خطوة {currentStep} من 4
                </span>
              </div>

              <div className="flex-1 space-y-6">
                {/* Step 1: Business */}
                {currentStep === 1 && (
                  <div className="space-y-5 animate-fade-in">
                    <div>
                      <label className="label-text">اسم النشاط التجاري</label>
                      <input
                        type="text"
                        name="businessName"
                        placeholder="مثال: شركة النور للتجارة"
                        className="input-field text-right"
                        value={formData.businessName}
                        onChange={handleChange}
                        autoFocus
                      />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div>
                        <label className="label-text">العملة</label>
                        <div className="relative">
                          <input
                            type="text"
                            value="جنية مصري (EGP)"
                            disabled
                            className="input-field text-gray-400 bg-white/5 cursor-not-allowed"
                          />
                        </div>
                      </div>
                      {/* Empty filler div to keep grid balance if needed, or remove grid */}
                    </div>
                  </div>
                )}

                {/* Step 2: Owner */}
                {currentStep === 2 && (
                  <div className="space-y-5 animate-fade-in">
                    <div>
                      <label className="label-text">الاسم بالكامل</label>
                      <input
                        type="text"
                        name="ownerName"
                        placeholder="مثال: أحمد محمد"
                        className="input-field text-right"
                        value={formData.ownerName}
                        onChange={handleChange}
                        autoFocus
                      />
                    </div>
                    <div>
                      <label className="label-text">البريد الإلكتروني</label>
                      <input
                        type="email"
                        name="email"
                        placeholder="ahmed@example.com"
                        className="input-field text-right"
                        dir="ltr"
                        value={formData.email}
                        onChange={handleChange}
                      />
                      <p className="text-xs text-gray-500 mt-1 mr-1 text-right">
                        سيستخدم هذا البريد لتسجيل الدخول
                      </p>
                    </div>
                    <div>
                      <label className="label-text">رقم الهاتف</label>
                      <input
                        type="tel"
                        name="phone"
                        placeholder="01000000000"
                        className="input-field text-right"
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
                        title="شهري"
                        price="300 EGP"
                        period="/شهر"
                        selected={formData.plan === "monthly"}
                        onClick={() => handlePlanSelect("monthly")}
                      />
                      <PlanCard
                        id="yearly"
                        title="سنوي"
                        price="3000 EGP"
                        period="/سنة"
                        badge="وفر 17%"
                        selected={formData.plan === "yearly"}
                        onClick={() => handlePlanSelect("yearly")}
                      />
                    </div>
                    <PlanCard
                      id="trial"
                      title="تجربة مجانية"
                      price="مجاناً"
                      period="14 يوم"
                      selected={formData.plan === "trial"}
                      onClick={() => handlePlanSelect("trial")}
                    />

                    <p className="text-sm text-gray-400 text-center mt-6 bg-yellow-500/10 border border-yellow-500/20 p-3 rounded-lg">
                      <span className="block font-bold text-yellow-500 mb-1">
                        ملاحظة هامة
                      </span>
                      لن يتم تفعيل الاشتراك فوراً. يجب الموافقة على الطلب يدوياً
                      من قبل إدارة النظام بعد المراجعة.
                    </p>
                  </div>
                )}

                {/* Step 4: Review */}
                {currentStep === 4 && (
                  <div className="space-y-6 animate-fade-in">
                    <div className="bg-white/5 p-4 rounded-xl border border-white/10 space-y-3">
                      <h3 className="text-lg font-bold text-primary border-b border-white/10 pb-2 mb-2">
                        معلومات النشاط
                      </h3>
                      <div className="flex justify-between">
                        <span className="text-gray-400">الاسم التجاري:</span>
                        <span className="font-medium">
                          {formData.businessName}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">العملة:</span>
                        <span className="font-medium">جنية مصري (EGP)</span>
                      </div>
                    </div>

                    <div className="bg-white/5 p-4 rounded-xl border border-white/10 space-y-3">
                      <h3 className="text-lg font-bold text-primary border-b border-white/10 pb-2 mb-2">
                        معلومات المالك
                      </h3>
                      <div className="flex justify-between">
                        <span className="text-gray-400">الاسم:</span>
                        <span className="font-medium">
                          {formData.ownerName}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">
                          البريد الإلكتروني:
                        </span>
                        <span className="font-medium" dir="ltr">
                          {formData.email}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">رقم الهاتف:</span>
                        <span className="font-medium" dir="ltr">
                          {formData.phone}
                        </span>
                      </div>
                    </div>

                    <div className="bg-white/5 p-4 rounded-xl border border-white/10 space-y-3">
                      <h3 className="text-lg font-bold text-primary border-b border-white/10 pb-2 mb-2">
                        خطة الاشتراك
                      </h3>
                      <div className="flex justify-between">
                        <span className="text-gray-400">الخطة المختارة:</span>
                        <span className="font-medium">
                          {formData.plan === "monthly" && "شهري"}
                          {formData.plan === "yearly" && "سنوي"}
                          {formData.plan === "trial" && "تجربة مجانية"}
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
                          className="peer h-5 w-5 cursor-pointer appearance-none rounded-md border border-blue-500/50 bg-white/5 checked:bg-blue-500 transition-all"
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
                        className="text-sm text-gray-300 cursor-pointer select-none"
                      >
                        أقر بأن جميع البيانات المدخلة صحيحة .
                      </label>
                    </div>
                  </div>
                )}
              </div>

              {/* Error Message */}
              {error && (
                <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 text-red-500 rounded-lg text-sm mb-4">
                  {error}
                </div>
              )}

              {/* Navigation Buttons */}
              <div className="mt-8 flex justify-between pt-6 border-t border-white/5">
                <button
                  type="button"
                  onClick={prevStep}
                  disabled={currentStep === 1 || loading}
                  className={`px-6 py-2.5 rounded-lg text-base font-medium transition-colors ${currentStep === 1 || loading
                    ? "text-gray-600 cursor-not-allowed"
                    : "text-gray-300 hover:text-white hover:bg-white/5"
                    }`}
                >
                  رجوع
                </button>

                {currentStep < 4 ? (
                  <button
                    type="button"
                    onClick={nextStep}
                    disabled={!isStepValid()}
                    className={`group flex items-center gap-2 px-8 py-2.5 rounded-lg text-base font-bold shadow-lg transition-all 
                      ${!isStepValid()
                        ? "bg-gray-800 text-gray-500 cursor-not-allowed shadow-none"
                        : "bg-primary hover:bg-primary/90 text-white shadow-primary/25 active:scale-95"
                      }`}
                  >
                    متابعة
                    <Icons.ChevronLeft
                      className={`w-5 h-5 transition-transform ${isStepValid() ? "group-hover:-translate-x-1" : ""
                        }`}
                    />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!isStepValid() || loading}
                    className={`group flex items-center gap-2 px-8 py-2.5 rounded-lg text-base font-bold cursor-pointer shadow-lg transition-all
                       ${!isStepValid() || loading
                        ? "bg-gray-800 text-gray-500 cursor-not-allowed shadow-none"
                        : "bg-white text-black hover:bg-gray-100 shadow-white/10 active:scale-95"
                      }`}
                  >
                    {loading ? "جاري الإرسال..." : "إتمام الإعداد"}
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
          dir="rtl"
        >
          <div className="glass-panel w-full max-w-md p-8 rounded-2xl border border-white/10 shadow-2xl relative">
            <button
              onClick={() => setShowRestore(false)}
              className="absolute top-4 left-4 text-gray-400 hover:text-white"
            >
              <Icons.X />
            </button>

            <h2 className="text-2xl font-bold text-white mb-2 text-center">
              استعادة الاشتراك
            </h2>
            <p className="text-gray-400 text-center mb-6 text-sm">
              أدخل بريدك الإلكتروني ورقم الهاتف لاسترجاع ترخيصك النشط.
            </p>

            <div className="space-y-4">
              <div>
                <label className="label-text">البريد الإلكتروني</label>
                <input
                  type="email"
                  placeholder="ahmed@example.com"
                  className="input-field text-right"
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
                <label className="label-text">رقم الهاتف</label>
                <input
                  type="tel"
                  placeholder="01000000000"
                  className="input-field text-right"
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
                <label className="label-text">كلمة مرور الاستعادة</label>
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
                <p className="text-red-400 text-sm text-center">{error}</p>
              )}

              <button
                onClick={async () => {
                  setLoading(true);
                  setError("");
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
                      const { createSecureConfig } = await import("@/app/utils/security");
                      const secureConfig = await createSecureConfig(baseConfig);
                      const { saveConfig } = await import("@/app/utils/db");
                      await saveConfig(secureConfig);

                      localStorage.setItem("app_session", "active");
                      setPreloading(true);
                      setShowRestore(false);
                      const { triggerPrecaching } = await import("@/app/utils/precache");
                      await triggerPrecaching();
                    } else {
                      if (!response.ok) throw new Error(result.message);
                      setError("لم يتم العثور على اشتراك نشط بهذه البيانات.");
                    }
                  } catch (e) {
                    setError("فشل الاستعادة. تأكد من صحة البيانات.");
                  } finally {
                    setLoading(false);
                  }
                }}
                disabled={loading || !restoreData.email || !restoreData.phone || !restoreData.password}
                className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-primary/25 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? "جاري البحث..." : "استعادة"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preloading Overlay */}
      {preloading && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md animate-fade-in" dir="rtl">
          <div className="flex flex-col items-center text-center space-y-6 max-w-sm px-6">
            <div className="relative">
              <div className="w-24 h-24 border-4 border-primary/20 rounded-full animate-spin border-t-primary" />
              <div className="absolute inset-0 flex items-center justify-center">
                <Icons.Check className="w-10 h-10 text-primary animate-pulse" />
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl font-bold text-white">تم تسجيل الدخول بنجاح!</h2>
              <p className="text-gray-400 text-sm leading-relaxed">
                جاري تحضير التطبيق للعمل بدون اتصال بالإنترنت...
                <span className="block mt-1">يرجى الانتظار لحظات.</span>
              </p>
            </div>

            {/* Unified Install & Navigation Section */}
            <div className="w-full space-y-4">
              {deferredPrompt ? (
                <div className="p-4 bg-primary/10 border border-primary/20 rounded-2xl animate-scale-in">
                  <p className="text-xs text-primary mb-3 font-bold">💡 نصيحة للوصول السريع</p>
                  <button
                    onClick={handleInstallApp}
                    className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-primary/20 flex items-center justify-center gap-2 active:scale-95"
                  >
                    <Icons.Download className="w-5 h-5" />
                    تثبيت التطبيق على الجهاز
                  </button>
                </div>
              ) : (
                <div className="w-full space-y-3">
                  <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full bg-primary animate-[loading-progress_2s_ease-in-out_infinite]" />
                  </div>
                  <p className="text-[10px] text-gray-500 text-center animate-pulse">جاري تحضير البيانات المحلية...</p>
                </div>
              )}

              <button
                onClick={() => router.replace("/dashboard")}
                className="w-full text-xs text-gray-400 hover:text-primary transition-all py-2 border border-white/5 rounded-xl hover:bg-white/5 flex items-center justify-center gap-2"
              >
                المتابعة للوحة التحكم
                <Icons.ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Sub-components

function StepIndicator({ step, current, icon: Icon, title, subtitle }) {
  const isActive = current === step;
  const isCompleted = current > step;

  return (
    <div
      className={`flex items-center gap-4 transition-opacity duration-300 ${isActive || isCompleted ? "opacity-100" : "opacity-40"
        }`}
    >
      <div
        className={`
        relative flex items-center justify-center w-12 h-12 rounded-xl border transition-all duration-300 shrink-0
        ${isActive
            ? "bg-primary/20 border-primary text-primary shadow-[0_0_15px_rgba(124,58,237,0.3)]"
            : isCompleted
              ? "bg-primary border-primary text-white"
              : "bg-white/5 border-white/10 text-gray-500"
          }
      `}
      >
        {isCompleted ? (
          <Icons.Check className="w-6 h-6" />
        ) : (
          <Icon className="w-6 h-6" />
        )}
      </div>
      <div>
        <p
          className={`text-base font-bold transition-colors ${isActive ? "text-white" : "text-gray-300"
            }`}
        >
          {title}
        </p>
        <p className="text-sm text-gray-500">{subtitle}</p>
      </div>
    </div>
  );
}

function PlanCard({ id, title, price, period, badge, selected, onClick }) {
  return (
    <div
      onClick={onClick}
      className={`
        relative flex items-center justify-between p-5 rounded-xl border cursor-pointer transition-all duration-200 group
        ${selected
          ? "bg-primary/10 border-primary shadow-[0_0_0_1px_rgba(124,58,237,1)]"
          : "bg-white/5 border-white/10 hover:bg-white/10 hover:border-white/20"
        }
      `}
    >
      <div className="flex items-center gap-4">
        <div
          className={`
          w-5 h-5 rounded-full border flex items-center justify-center transition-colors shrink-0
          ${selected
              ? "border-primary bg-primary"
              : "border-gray-500 group-hover:border-gray-400"
            }
        `}
        >
          {selected && <div className="w-2 h-2 rounded-full bg-white" />}
        </div>
        <div>
          <h3
            className={`font-bold text-lg ${selected ? "text-primary" : "text-white"
              }`}
          >
            {title}
          </h3>
          {badge && (
            <span className="inline-block mt-1 text-[11px] bg-green-500/20 text-green-400 px-2 py-0.5 rounded-full font-medium">
              {badge}
            </span>
          )}
        </div>
      </div>
      <div className="text-left rtl:text-left pl-2">
        <span className="block text-xl font-bold text-white whitespace-nowrap">
          {price}
        </span>
        <span className="text-sm text-gray-500">{period}</span>
      </div>
    </div>
  );
}
