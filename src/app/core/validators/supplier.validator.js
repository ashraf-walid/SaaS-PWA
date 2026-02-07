// src/app/core/validators/supplier.validator.js

export function validateSupplier(supplier) {
    const errors = [];

    // Required: Name
    if (!supplier.name || supplier.name.trim() === "") {
        errors.push("اسم المورد مطلوب (Supplier name is required)");
    }

    // Optional but must be valid if provided: Email
    if (supplier.email && supplier.email.trim() !== "") {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(supplier.email)) {
            errors.push("البريد الإلكتروني غير صحيح (Invalid email)");
        }
    }

    // Optional but must be valid if provided: Phone
    if (supplier.phone && supplier.phone.trim() !== "") {
        // More lenient regex: allows digits (including Eastern Arabic), +, -, (, ), and spaces
        const phoneRegex = /^[\d\s+\-()٠-٩]+$/;
        if (!phoneRegex.test(supplier.phone)) {
            errors.push("رقم الهاتف غير صحيح (Invalid phone number)");
        }
    }

    // Financial Rules
    if (typeof supplier.openingBalance !== "number" || isNaN(supplier.openingBalance)) {
        errors.push("الرصيد الافتتاحي يجب أن يكون رقماً");
    }

    if (supplier.openingBalance < 0) {
        errors.push("الرصيد الافتتاحي لا يمكن أن يكون سالبًا");
    }

    if (!["DEBIT", "CREDIT"].includes(supplier.balanceType)) {
        errors.push("نوع الرصيد غير صالح");
    }

    return {
        isValid: errors.length === 0,
        errors
    };
}
