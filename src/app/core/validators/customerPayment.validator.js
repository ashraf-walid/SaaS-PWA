export const validateCustomerPayment = (data) => {
    const errors = [];

    if (!data.customerId) {
        errors.push("يجب تحديد العميل");
    }

    if (!data.amount || isNaN(data.amount) || parseFloat(data.amount) <= 0) {
        errors.push("يجب إدخال مبلغ صحيح أكبر من صفر");
    }

    if (!data.paymentDate) {
        errors.push("تاريخ الدفع مطلوب");
    }

    if (data.paymentMethod === 'BANK_TRANSFER') {
        if (!data.bankName) errors.push("اسم البنك مطلوب للتحويل البنكي");
        if (!data.transferReference) errors.push("رقم التحويل مطلوب");
    }

    if (data.paymentMethod === 'CHECK') {
        if (!data.checkNumber) errors.push("رقم الشيك مطلوب");
        if (!data.checkDate) errors.push("تاريخ استحقاق الشيك مطلوب");
    }

    return {
        isValid: errors.length === 0,
        errors
    };
};
