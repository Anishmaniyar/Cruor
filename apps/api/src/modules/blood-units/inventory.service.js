import * as inventoryRepository from "./inventory.repository.js";

/**
 * Inventory summary (available units grouped by blood group) plus a
 * paginated, filterable list of the hospital's blood units.
 */
export const getHospitalInventoryService = async (
  hospitalId,
  page = 1,
  limit = 10,
  bloodGroup,
  status,
) => {
  // Expire units past their expiration date before reading inventory.
  await inventoryRepository.expireOverdueUnitsRepository(hospitalId);

  const [groups, list] = await Promise.all([
    inventoryRepository.getHospitalInventoryRepository(hospitalId),
    inventoryRepository.findInventoryUnitsRepository(hospitalId, {
      page,
      limit,
      bloodGroup,
      status,
    }),
  ]);

  return {
    inventoryData: groups,
    units: list.units,
    total: list.total,
  };
};
