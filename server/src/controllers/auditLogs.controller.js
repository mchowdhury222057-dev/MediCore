const prisma = require('../config/prisma');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');

const getAuditLogs = asyncHandler(async (req, res) => {
  const { search, entity, page = 1, limit = 20 } = req.query;
  const where = {
    AND: [
      entity ? { entity } : {},
      search
        ? {
            OR: [
              { action: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {},
    ],
  };
  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: { user: { select: { name: true, email: true, role: true } } },
      skip,
      take: Number(limit),
      orderBy: { createdAt: 'desc' },
    }),
    prisma.auditLog.count({ where }),
  ]);

  sendSuccess(res, {
    message: 'Audit logs retrieved',
    data: items,
    meta: { total, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / limit) || 1 },
  });
});

module.exports = { getAuditLogs };
