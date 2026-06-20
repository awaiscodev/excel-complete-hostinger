Loaded Prisma config from "D:\excel-sheet-management-dashboard\backend\prisma.config.ts".
-- CreateTable
CREATE TABLE `users` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `password` VARCHAR(191) NOT NULL,
    `password_plain` VARCHAR(191) NULL,
    `role` VARCHAR(191) NOT NULL DEFAULT 'user',
    `created_by` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `users_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sheets` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `file_name` VARCHAR(191) NOT NULL,
    `uploaded_by` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `field_defs` JSON NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sheet_access` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `sheet_id` INTEGER NOT NULL,
    `user_id` INTEGER NOT NULL,
    `granted_by` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `sheet_access_sheet_id_user_id_key`(`sheet_id`, `user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sheet_rows` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `sheet_id` INTEGER NOT NULL,
    `row_data` JSON NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `checked_by` INTEGER NULL,
    `checked_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ip_search_logs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `ip` VARCHAR(191) NOT NULL,
    `country` VARCHAR(191) NULL,
    `state` VARCHAR(191) NULL,
    `city` VARCHAR(191) NULL,
    `isp` VARCHAR(191) NULL,
    `raw_data` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ip_link_sheets` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `file_name` VARCHAR(191) NOT NULL,
    `base_link` VARCHAR(191) NOT NULL,
    `base_ip` VARCHAR(191) NOT NULL,
    `base_pass` VARCHAR(191) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT false,
    `uploaded_by` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ip_link_rows` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `sheet_id` INTEGER NOT NULL,
    `state` VARCHAR(191) NOT NULL,
    `digits` VARCHAR(191) NOT NULL,
    `is_used` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ip_link_usages` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `sheet_id` INTEGER NOT NULL,
    `row_id` INTEGER NOT NULL,
    `user_id` INTEGER NOT NULL,
    `final_link` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ip_api_keys` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `username` VARCHAR(191) NOT NULL,
    `api_key` VARCHAR(191) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT false,
    `credits_used` INTEGER NULL,
    `credits_remaining` INTEGER NULL,
    `last_checked_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `created_by` INTEGER NULL,
    `ipinfo_token` VARCHAR(191) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_agent_configs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `header` VARCHAR(255) NOT NULL,
    `suffix` VARCHAR(255) NOT NULL,
    `dot_zero` VARCHAR(191) NOT NULL DEFAULT '.0.',
    `mid_dot` VARCHAR(191) NOT NULL DEFAULT '.',
    `version_min` INTEGER NOT NULL,
    `version_max` INTEGER NOT NULL,
    `version_start_min` INTEGER NOT NULL,
    `version_start_max` INTEGER NOT NULL,
    `rand_mid_min` INTEGER NOT NULL,
    `rand_mid_max` INTEGER NOT NULL,
    `rand_end_min` INTEGER NOT NULL,
    `rand_end_max` INTEGER NOT NULL,
    `links_per_batch` INTEGER NOT NULL DEFAULT 10,
    `is_active` BOOLEAN NOT NULL DEFAULT false,
    `created_by` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `android_user_agent_configs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `os_prefix` VARCHAR(255) NOT NULL DEFAULT 'Mozilla/5.0 (Linux; Android ',
    `webkit_part` VARCHAR(255) NOT NULL DEFAULT ') AppleWebKit/537.36 (KHTML, like Gecko) Chrome/',
    `suffix` VARCHAR(255) NOT NULL DEFAULT ' Mobile Safari/537.36',
    `dot_zero` VARCHAR(191) NOT NULL DEFAULT '.0.',
    `mid_dot` VARCHAR(191) NOT NULL DEFAULT '.',
    `models` TEXT NOT NULL,
    `android_version_min` INTEGER NOT NULL,
    `android_version_max` INTEGER NOT NULL,
    `version_min` INTEGER NOT NULL,
    `version_max` INTEGER NOT NULL,
    `version_start_min` INTEGER NOT NULL,
    `version_start_max` INTEGER NOT NULL,
    `rand_mid_min` INTEGER NOT NULL,
    `rand_mid_max` INTEGER NOT NULL,
    `rand_end_min` INTEGER NOT NULL,
    `rand_end_max` INTEGER NOT NULL,
    `links_per_batch` INTEGER NOT NULL DEFAULT 10,
    `is_active` BOOLEAN NOT NULL DEFAULT false,
    `created_by` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `iphone_safari_configs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `os_prefix` VARCHAR(255) NOT NULL DEFAULT 'Mozilla/5.0 (iPhone; CPU iPhone OS ',
    `mid_part` VARCHAR(255) NOT NULL DEFAULT ' like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/',
    `suffix` VARCHAR(255) NOT NULL DEFAULT ' Mobile/15E148 Safari/604.1',
    `ios_versions` TEXT NOT NULL,
    `safari_versions` TEXT NOT NULL,
    `links_per_batch` INTEGER NOT NULL DEFAULT 10,
    `is_active` BOOLEAN NOT NULL DEFAULT false,
    `created_by` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `iphone_chrome_configs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `os_prefix` VARCHAR(255) NOT NULL DEFAULT 'Mozilla/5.0 (iPhone; CPU iPhone OS ',
    `mid_part` VARCHAR(255) NOT NULL DEFAULT ' like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/',
    `suffix` VARCHAR(255) NOT NULL DEFAULT ' Mobile/15E148 Safari/604.1',
    `ios_versions` TEXT NOT NULL,
    `dot_zero` VARCHAR(20) NOT NULL DEFAULT '.0.',
    `mid_dot` VARCHAR(20) NOT NULL DEFAULT '.',
    `version_min` INTEGER NOT NULL DEFAULT 130,
    `version_max` INTEGER NOT NULL DEFAULT 140,
    `version_start_min` INTEGER NOT NULL DEFAULT 60,
    `version_start_max` INTEGER NOT NULL DEFAULT 72,
    `rand_mid_min` INTEGER NOT NULL DEFAULT 11,
    `rand_mid_max` INTEGER NOT NULL DEFAULT 99,
    `rand_end_min` INTEGER NOT NULL DEFAULT 100,
    `rand_end_max` INTEGER NOT NULL DEFAULT 220,
    `links_per_batch` INTEGER NOT NULL DEFAULT 10,
    `is_active` BOOLEAN NOT NULL DEFAULT false,
    `created_by` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_agent_logs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `config_id` INTEGER NOT NULL,
    `user_id` INTEGER NOT NULL,
    `user_agent` VARCHAR(512) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `my_user_agent_sheets` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `file_name` VARCHAR(191) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT false,
    `uploaded_by` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `my_user_agents` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `sheet_id` INTEGER NOT NULL,
    `category` VARCHAR(20) NOT NULL,
    `user_agent` VARCHAR(512) NOT NULL,
    `uploaded_by` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `my_user_agents_sheet_id_category_idx`(`sheet_id`, `category`),
    INDEX `my_user_agents_uploaded_by_idx`(`uploaded_by`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ipinfo_keys` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `token` VARCHAR(191) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT false,
    `requests_used` INTEGER NOT NULL DEFAULT 0,
    `monthly_limit` INTEGER NOT NULL DEFAULT 50000,
    `status` VARCHAR(191) NULL,
    `last_checked_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `created_by` INTEGER NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sheets` ADD CONSTRAINT `sheets_uploaded_by_fkey` FOREIGN KEY (`uploaded_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sheet_access` ADD CONSTRAINT `sheet_access_sheet_id_fkey` FOREIGN KEY (`sheet_id`) REFERENCES `sheets`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sheet_access` ADD CONSTRAINT `sheet_access_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sheet_access` ADD CONSTRAINT `sheet_access_granted_by_fkey` FOREIGN KEY (`granted_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sheet_rows` ADD CONSTRAINT `sheet_rows_sheet_id_fkey` FOREIGN KEY (`sheet_id`) REFERENCES `sheets`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sheet_rows` ADD CONSTRAINT `sheet_rows_checked_by_fkey` FOREIGN KEY (`checked_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ip_search_logs` ADD CONSTRAINT `ip_search_logs_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ip_link_sheets` ADD CONSTRAINT `ip_link_sheets_uploaded_by_fkey` FOREIGN KEY (`uploaded_by`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ip_link_rows` ADD CONSTRAINT `ip_link_rows_sheet_id_fkey` FOREIGN KEY (`sheet_id`) REFERENCES `ip_link_sheets`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ip_link_usages` ADD CONSTRAINT `ip_link_usages_sheet_id_fkey` FOREIGN KEY (`sheet_id`) REFERENCES `ip_link_sheets`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ip_link_usages` ADD CONSTRAINT `ip_link_usages_row_id_fkey` FOREIGN KEY (`row_id`) REFERENCES `ip_link_rows`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ip_link_usages` ADD CONSTRAINT `ip_link_usages_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ip_api_keys` ADD CONSTRAINT `ip_api_keys_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_agent_configs` ADD CONSTRAINT `user_agent_configs_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `android_user_agent_configs` ADD CONSTRAINT `android_user_agent_configs_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `iphone_safari_configs` ADD CONSTRAINT `iphone_safari_configs_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `iphone_chrome_configs` ADD CONSTRAINT `iphone_chrome_configs_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_agent_logs` ADD CONSTRAINT `user_agent_logs_config_id_fkey` FOREIGN KEY (`config_id`) REFERENCES `user_agent_configs`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_agent_logs` ADD CONSTRAINT `user_agent_logs_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `my_user_agent_sheets` ADD CONSTRAINT `my_user_agent_sheets_uploaded_by_fkey` FOREIGN KEY (`uploaded_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `my_user_agents` ADD CONSTRAINT `my_user_agents_sheet_id_fkey` FOREIGN KEY (`sheet_id`) REFERENCES `my_user_agent_sheets`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

