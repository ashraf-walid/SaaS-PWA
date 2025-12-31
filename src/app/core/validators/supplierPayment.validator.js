// src/app/core/validators/supplierPayment.validator.js

export function validateSupplierPayment(payment) {
    const errors = [];

    if (!payment.supplierId || payment.supplierId.trim() === "") {
        errors.push("يرجى اختيار المورد");
    }

    if (!payment.amount || parseFloat(payment.amount) <= 0) {
        errors.push("يرجى إدخال مبلغ الدفعة بشكل صحيح");
    }

    if (!payment.paymentMethod || !["CASH", "BANK_TRANSFER", "CHECK"].includes(payment.paymentMethod)) {
        errors.push("يرجى اختيار طريقة الدفع");
    }

    // Validate bank transfer fields
    if (payment.paymentMethod === "BANK_TRANSFER") {
        if (!payment.bankName || payment.bankName.trim() === "") {
            errors.push("يرجى إدخال اسم البنك");
        }
        if (!payment.transferReference || payment.transferReference.trim() === "") {
            errors.push("يرجى إدخال رقم المرجع/الحوالة");
        }
    }

    // Validate check fields
    if (payment.paymentMethod === "CHECK") {
        if (!payment.checkNumber || payment.checkNumber.trim() === "") {
            errors.push("يرجى إدخال رقم الشيك");
        }
        if (!payment.checkDate || payment.checkDate === 0) {
            errors.push("يرجى إدخال تاريخ الشيك");
        }
    }

    if (!payment.paymentDate || payment.paymentDate === 0) {
        errors.push("يرجى اختيار تاريخ الدفعة");
    }

    return {
        isValid: errors.length === 0,
        errors
    };
}
