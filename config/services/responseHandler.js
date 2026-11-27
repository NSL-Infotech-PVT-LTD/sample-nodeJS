// Success response function
const successResponse = (res, data = {}, statusCode = 200) => {
    return res.status(statusCode).json({
        status: true,
        code: statusCode,
        data: data
    });
};

const errorResponse = (res, error = {}, statusCode = 500) => {
    console.error("Error:", error);
    return res.status(statusCode).json({
        status: false,
        code: statusCode,
        data: {},
        error: error
    });
};

module.exports = { successResponse, errorResponse };
