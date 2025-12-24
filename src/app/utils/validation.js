// Utility functions for form validation
export const validateEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
};

export const validatePhone = (phone) => {
    const phoneRegex = /^(?:\+|00)?20(10|11|12|15)[0-9]{8}$|^01(0|1|2|5)[0-9]{8}$/;
    return phoneRegex.test(phone);
};

export const validateName = (name) => {
    return name.trim().length >= 2;
};

