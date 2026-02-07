// src/app/core/validators/customer.validator.js

export function validateCustomer(customer) {
    const errors = [];

    // Required: Name
    if (!customer.name || customer.name.trim() === "") {
        errors.push("اسم العميل مطلوب (Name is required)");
    }

    // Optional but must be valid if provided: Email
    if (customer.email && customer.email.trim() !== "") {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(customer.email)) {
            errors.push("البريد الإلكتروني غير صحيح (Invalid email)");
        }
    }

    // Optional but must be valid if provided: Phone
    if (customer.phone && customer.phone.trim() !== "") {
        // More lenient regex: allows digits (including Eastern Arabic), +, -, (, ), and spaces
        const phoneRegex = /^[\d\s+\-()٠-٩]+$/;
        if (!phoneRegex.test(customer.phone)) {
            errors.push("رقم الهاتف غير صحيح (Invalid phone number)");
        }
    }

    // Financial Rules
    if (typeof customer.openingBalance !== "number" || isNaN(customer.openingBalance)) {
        errors.push("الرصيد الافتتاحي يجب أن يكون رقماً (Opening balance must be a number)");
    }

    if (customer.openingBalance < 0) {
        errors.push("الرصيد الافتتاحي لا يمكن أن يكون سالبًا");
    }

    if (!["DEBIT", "CREDIT"].includes(customer.balanceType)) {
        errors.push("نوع الرصيد غير صالح (Invalid balance type)");
    }

    return {
        isValid: errors.length === 0,
        errors
    };
}
