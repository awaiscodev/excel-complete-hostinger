-- CreateTable
CREATE TABLE "ip_link_sheets" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "base_link" TEXT NOT NULL,
    "base_ip" TEXT NOT NULL,
    "base_pass" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "uploaded_by" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ip_link_sheets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ip_link_rows" (
    "id" SERIAL NOT NULL,
    "sheet_id" INTEGER NOT NULL,
    "state" TEXT NOT NULL,
    "digits" TEXT NOT NULL,
    "is_used" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ip_link_rows_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ip_link_usages" (
    "id" SERIAL NOT NULL,
    "sheet_id" INTEGER NOT NULL,
    "row_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "final_link" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ip_link_usages_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "ip_link_sheets" ADD CONSTRAINT "ip_link_sheets_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ip_link_rows" ADD CONSTRAINT "ip_link_rows_sheet_id_fkey" FOREIGN KEY ("sheet_id") REFERENCES "ip_link_sheets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ip_link_usages" ADD CONSTRAINT "ip_link_usages_sheet_id_fkey" FOREIGN KEY ("sheet_id") REFERENCES "ip_link_sheets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ip_link_usages" ADD CONSTRAINT "ip_link_usages_row_id_fkey" FOREIGN KEY ("row_id") REFERENCES "ip_link_rows"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ip_link_usages" ADD CONSTRAINT "ip_link_usages_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
