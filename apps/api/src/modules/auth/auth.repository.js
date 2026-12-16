// Refresh Token CRUD

export const createRefreshTokenRepo = async (tx, data) => {
  return await tx.refreshToken.create({ data });
};

export const findRefreshTokenByHashRepo = async (tx, tokenHash) => {
  return await tx.refreshToken.findFirst({
    where: { tokenHash },
  });
};

export const findActiveRefreshTokenRepo = async (tx, userId, hospitalId = null) => {
  const where = {
    userId,
    isRevoked: false,
    ...(hospitalId && { hospitalId }),
  };
  return await tx.refreshToken.findFirst({
    where,
    orderBy: { createdAt: "desc" },
  });
};

export const revokeRefreshTokenRepo = async (tx, tokenId) => {
  return await tx.refreshToken.update({
    where: { id: tokenId },
    data: { isRevoked: true },
  });
};

export const revokeAllUserRefreshTokensRepo = async (tx, userId, hospitalId = null) => {
  const where = {
    userId,
    ...(hospitalId && { hospitalId }),
    isRevoked: false,
  };
  return await tx.refreshToken.updateMany({
    where,
    data: { isRevoked: true },
  });
};
