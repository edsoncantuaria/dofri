ALTER TABLE `messages` ADD `provider_message_id` text;--> statement-breakpoint
CREATE INDEX `messages_provider_idx` ON `messages` (`business_id`,`provider_message_id`);