const { body, validationResult } = require("express-validator");

// Function to format field names (remove underscores and capitalize words)
const formatFieldName = (fieldName) => {
    return fieldName
        .split("_")
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
};

// Validator for required fields
const requiredFieldValidator = (fieldName) => {
    const formattedField = formatFieldName(fieldName);

    if (fieldName === "email") {
        return body(fieldName)
            .notEmpty()
            .withMessage(`${formattedField} field is required.`)
            .isEmail()
            .withMessage(`${formattedField} is not valid.`)
            .trim();
    }
    if (fieldName === "device_token") {
        return body(fieldName)
            .notEmpty()
            .withMessage(`${formattedField} is required.`)
            .isLength({ min: 10 })
            .withMessage(`${formattedField} must be at least 10 characters long.`);
    }
    if (fieldName === "password") {
        return body(fieldName)
            .notEmpty()
            .withMessage(`${formattedField} is required.`)
            .isLength({ min: 8 })
            .withMessage(`${formattedField} must be at least 8 characters long.`)
            .matches(/[A-Z]/)
            .withMessage(`${formattedField} must contain at least one uppercase letter.`)
            .matches(/[a-z]/)
            .withMessage(`${formattedField} must contain at least one lowercase letter.`)
            .matches(/[0-9]/)
            .withMessage(`${formattedField} must contain at least one number.`)
            .matches(/[\W_]/)
            .withMessage(`${formattedField} must contain at least one special character.`);
    }
    if (fieldName === "confirmPassword") {
        return body(fieldName)
            .notEmpty()
            .withMessage(`${formattedField} is required.`)
            .isLength({ min: 8 })
            .withMessage(`${formattedField} must be at least 8 characters long.`)
            .matches(/[A-Z]/)
            .withMessage(`${formattedField} must contain at least one uppercase letter.`)
            .matches(/[a-z]/)
            .withMessage(`${formattedField} must contain at least one lowercase letter.`)
            .matches(/[0-9]/)
            .withMessage(`${formattedField} must contain at least one number.`)
            .matches(/[\W_]/)
            .withMessage(`${formattedField} must contain at least one special character.`);
    }
    if (fieldName === "role") {
        return body(fieldName)
            .notEmpty()
            .withMessage(`${formattedField} is required.`)
            .isIn(["tenant", "landlord"])
            .withMessage(`${formattedField} must be either 'tenant' or 'landlord'.`);
    }
    if (fieldName === "is_agree") {
        return body(fieldName)
            .notEmpty()
            .withMessage(`Please accept terms and conditions`)
            .trim();
    }
    return body(fieldName)
        .notEmpty()
        .withMessage(`${formattedField} is required.`)
        .trim();
};

// Middleware to validate request
const validate = (req, res, next) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        return res.status(422).json({
            status: false,
            code: 422,
            data: {},
            error: errors.array()[0].msg,
        });
    }

    next();
};

module.exports = { requiredFieldValidator, validate };
