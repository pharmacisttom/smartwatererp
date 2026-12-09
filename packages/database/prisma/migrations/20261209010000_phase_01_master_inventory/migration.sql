-- CreateTable
CREATE TABLE `unit_conversions` (
    `id` VARCHAR(191) NOT NULL,
    `from_unit_id` VARCHAR(191) NOT NULL,
    `to_unit_id` VARCHAR(191) NOT NULL,
    `factor` DECIMAL(14, 4) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `unit_conversions_from_unit_id_to_unit_id_key`(`from_unit_id`, `to_unit_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `suppliers` (
    `id` VARCHAR(191) NOT NULL,
    `company_id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(40) NOT NULL,
    `name_th` VARCHAR(200) NOT NULL,
    `name_en` VARCHAR(200) NULL,
    `supplier_type` ENUM('RAW_MATERIAL', 'PACKAGING', 'EQUIPMENT', 'SERVICE', 'GENERAL') NOT NULL,
    `tax_id` VARCHAR(20) NULL,
    `phone` VARCHAR(40) NOT NULL,
    `email` VARCHAR(150) NULL,
    `address` TEXT NOT NULL,
    `payment_term_days` INTEGER NOT NULL DEFAULT 30,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `version` INTEGER NOT NULL DEFAULT 1,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `created_by` VARCHAR(64) NULL,
    `updated_by` VARCHAR(64) NULL,

    INDEX `suppliers_company_id_is_active_idx`(`company_id`, `is_active`),
    INDEX `suppliers_supplier_type_idx`(`supplier_type`),
    UNIQUE INDEX `suppliers_company_id_code_key`(`company_id`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `warehouses` (
    `id` VARCHAR(191) NOT NULL,
    `company_id` VARCHAR(191) NOT NULL,
    `branch_id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(30) NOT NULL,
    `name_th` VARCHAR(200) NOT NULL,
    `name_en` VARCHAR(200) NOT NULL,
    `warehouse_type` ENUM('RAW_MATERIAL', 'PACKAGING', 'FINISHED_GOODS', 'SPARE_PARTS', 'RETURNABLE_CONTAINER', 'VEHICLE') NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `version` INTEGER NOT NULL DEFAULT 1,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `created_by` VARCHAR(64) NULL,
    `updated_by` VARCHAR(64) NULL,

    INDEX `warehouses_branch_id_is_active_idx`(`branch_id`, `is_active`),
    INDEX `warehouses_warehouse_type_idx`(`warehouse_type`),
    UNIQUE INDEX `warehouses_company_id_code_key`(`company_id`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `stock_lots` (
    `id` VARCHAR(191) NOT NULL,
    `company_id` VARCHAR(191) NOT NULL,
    `product_id` VARCHAR(191) NOT NULL,
    `lot_number` VARCHAR(60) NOT NULL,
    `barcode` VARCHAR(80) NULL,
    `qc_status` ENUM('PENDING', 'RELEASED', 'QUARANTINED', 'REJECTED', 'RECALLED') NOT NULL DEFAULT 'PENDING',
    `manufactured_at` DATETIME(3) NULL,
    `expires_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `created_by` VARCHAR(64) NULL,

    UNIQUE INDEX `stock_lots_barcode_key`(`barcode`),
    INDEX `stock_lots_product_id_qc_status_idx`(`product_id`, `qc_status`),
    INDEX `stock_lots_expires_at_idx`(`expires_at`),
    UNIQUE INDEX `stock_lots_company_id_product_id_lot_number_key`(`company_id`, `product_id`, `lot_number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `stock_balances` (
    `id` VARCHAR(191) NOT NULL,
    `warehouse_id` VARCHAR(191) NOT NULL,
    `product_id` VARCHAR(191) NOT NULL,
    `lot_id` VARCHAR(191) NOT NULL,
    `qty_on_hand` DECIMAL(14, 4) NOT NULL DEFAULT 0.0000,
    `qty_reserved` DECIMAL(14, 4) NOT NULL DEFAULT 0.0000,
    `reorder_point` DECIMAL(14, 4) NOT NULL DEFAULT 0.0000,
    `safety_stock` DECIMAL(14, 4) NOT NULL DEFAULT 0.0000,
    `version` INTEGER NOT NULL DEFAULT 1,
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `stock_balances_warehouse_id_product_id_idx`(`warehouse_id`, `product_id`),
    UNIQUE INDEX `stock_balances_warehouse_id_product_id_lot_id_key`(`warehouse_id`, `product_id`, `lot_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `stock_movements` (
    `id` VARCHAR(191) NOT NULL,
    `company_id` VARCHAR(191) NOT NULL,
    `movement_no` VARCHAR(64) NOT NULL,
    `movement_type` ENUM('RECEIVE', 'ISSUE', 'TRANSFER_OUT', 'TRANSFER_IN', 'ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'REVERSAL') NOT NULL,
    `warehouse_id` VARCHAR(191) NOT NULL,
    `related_warehouse_id` VARCHAR(64) NULL,
    `product_id` VARCHAR(191) NOT NULL,
    `lot_id` VARCHAR(191) NOT NULL,
    `unit_id` VARCHAR(191) NOT NULL,
    `qty` DECIMAL(14, 4) NOT NULL,
    `base_qty` DECIMAL(14, 4) NOT NULL,
    `unit_cost` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `total_cost` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    `balance_after` DECIMAL(14, 4) NOT NULL,
    `reference_no` VARCHAR(80) NULL,
    `notes` VARCHAR(500) NULL,
    `idempotency_key` VARCHAR(100) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_by` VARCHAR(64) NULL,

    UNIQUE INDEX `stock_movements_movement_no_key`(`movement_no`),
    UNIQUE INDEX `stock_movements_idempotency_key_key`(`idempotency_key`),
    INDEX `stock_movements_warehouse_id_product_id_created_at_idx`(`warehouse_id`, `product_id`, `created_at`),
    INDEX `stock_movements_movement_type_created_at_idx`(`movement_type`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `stock_counts` (
    `id` VARCHAR(191) NOT NULL,
    `company_id` VARCHAR(191) NOT NULL,
    `count_no` VARCHAR(64) NOT NULL,
    `warehouse_id` VARCHAR(191) NOT NULL,
    `status` ENUM('DRAFT', 'POSTED', 'CANCELLED') NOT NULL DEFAULT 'DRAFT',
    `notes` VARCHAR(500) NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `counted_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `posted_at` DATETIME(3) NULL,
    `created_by` VARCHAR(64) NULL,
    `posted_by` VARCHAR(64) NULL,

    UNIQUE INDEX `stock_counts_count_no_key`(`count_no`),
    INDEX `stock_counts_warehouse_id_status_idx`(`warehouse_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `stock_count_lines` (
    `id` VARCHAR(191) NOT NULL,
    `stock_count_id` VARCHAR(191) NOT NULL,
    `product_id` VARCHAR(191) NOT NULL,
    `lot_id` VARCHAR(191) NOT NULL,
    `system_qty` DECIMAL(14, 4) NOT NULL,
    `counted_qty` DECIMAL(14, 4) NOT NULL,
    `variance_qty` DECIMAL(14, 4) NOT NULL,

    UNIQUE INDEX `stock_count_lines_stock_count_id_product_id_lot_id_key`(`stock_count_id`, `product_id`, `lot_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `unit_conversions` ADD CONSTRAINT `unit_conversions_from_unit_id_fkey` FOREIGN KEY (`from_unit_id`) REFERENCES `units_of_measure`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `unit_conversions` ADD CONSTRAINT `unit_conversions_to_unit_id_fkey` FOREIGN KEY (`to_unit_id`) REFERENCES `units_of_measure`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `suppliers` ADD CONSTRAINT `suppliers_company_id_fkey` FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `warehouses` ADD CONSTRAINT `warehouses_company_id_fkey` FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `warehouses` ADD CONSTRAINT `warehouses_branch_id_fkey` FOREIGN KEY (`branch_id`) REFERENCES `branches`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_lots` ADD CONSTRAINT `stock_lots_company_id_fkey` FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_lots` ADD CONSTRAINT `stock_lots_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_balances` ADD CONSTRAINT `stock_balances_warehouse_id_fkey` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_balances` ADD CONSTRAINT `stock_balances_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_balances` ADD CONSTRAINT `stock_balances_lot_id_fkey` FOREIGN KEY (`lot_id`) REFERENCES `stock_lots`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_movements` ADD CONSTRAINT `stock_movements_company_id_fkey` FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_movements` ADD CONSTRAINT `stock_movements_warehouse_id_fkey` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_movements` ADD CONSTRAINT `stock_movements_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_movements` ADD CONSTRAINT `stock_movements_lot_id_fkey` FOREIGN KEY (`lot_id`) REFERENCES `stock_lots`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_movements` ADD CONSTRAINT `stock_movements_unit_id_fkey` FOREIGN KEY (`unit_id`) REFERENCES `units_of_measure`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_counts` ADD CONSTRAINT `stock_counts_company_id_fkey` FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_counts` ADD CONSTRAINT `stock_counts_warehouse_id_fkey` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_count_lines` ADD CONSTRAINT `stock_count_lines_stock_count_id_fkey` FOREIGN KEY (`stock_count_id`) REFERENCES `stock_counts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_count_lines` ADD CONSTRAINT `stock_count_lines_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_count_lines` ADD CONSTRAINT `stock_count_lines_lot_id_fkey` FOREIGN KEY (`lot_id`) REFERENCES `stock_lots`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
