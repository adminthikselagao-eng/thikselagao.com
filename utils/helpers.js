const { v4: uuidv4 } = require('uuid');

function generateId() {
  return uuidv4();
}

function generateOrderNumber() {
  const prefix = 'ORD';
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}-${timestamp}-${random}`;
}

function generateTenderNumber() {
  const prefix = 'TND';
  const year = new Date().getFullYear();
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `${prefix}-${year}-${random}`;
}

function paginate(query, params, page = 1, limit = 20) {
  const offset = (page - 1) * limit;
  return { limit, offset, page };
}

function formatResponse(data, page, limit, total) {
  return {
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  };
}

module.exports = { generateId, generateOrderNumber, generateTenderNumber, paginate, formatResponse };
