ALTER TABLE `businesses` ADD `whatsapp_provider` text DEFAULT 'waha' NOT NULL;--> statement-breakpoint
ALTER TABLE `businesses` ADD `meta_phone_number_id` text DEFAULT '' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `businesses_meta_phone_uq` ON `businesses` (`meta_phone_number_id`) WHERE "businesses"."meta_phone_number_id" <> '';--> statement-breakpoint
ALTER TABLE `contacts` ADD `wa_id` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `templates` ADD `meta_name` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `templates` ADD `meta_language` text DEFAULT 'pt_BR' NOT NULL;