-- Phase 4: cart & checkout support
ALTER TABLE `Coupon`
  ADD COLUMN `productIds` JSON NULL,
  ADD COLUMN `categoryIds` JSON NULL;

ALTER TABLE `Order`
  ADD COLUMN `idempotencyKey` VARCHAR(191) NULL,
  ADD UNIQUE INDEX `Order_idempotencyKey_key`(`idempotencyKey`);
