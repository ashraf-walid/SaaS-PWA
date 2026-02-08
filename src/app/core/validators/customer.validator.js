// src/app/core/validators/customer.validator.js

/**
 * Validate Egyptian mobile phone number only
 * - Accepts Arabic & English digits
 * - Removes hidden unicode characters
 * - Ensures Egyptian mobile format (11 digits)
 *
 * @param {string} phone
 * @returns {boolean}
 */
function isValidEgyptianPhone(phone) {
    if (!phone || phone.trim() === "") return true; // Optional field

    // Remove hidden / directional unicode characters
    let value = phone.replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "");

    // Convert Arabic digits to English
    const map = { "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9" };
    value = value.replace(/[٠-٩]/g, d => map[d]);

    // Must be digits only
    if (!/^\d+$/.test(value)) return false;

    // Egyptian mobile numbers only
    return /^(010|011|012|015)\d{8}$/.test(value);
}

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
        if (!isValidEgyptianPhone(customer.phone)) {
            errors.push("رقم الهاتف المصري غير صحيح (Invalid Egyptian phone number)");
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
