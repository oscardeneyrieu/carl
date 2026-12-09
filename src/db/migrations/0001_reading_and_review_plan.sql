ALTER TABLE `documents` ADD `reminders_started_at` integer;--> statement-breakpoint
ALTER TABLE `documents` ADD `session_cap` integer;--> statement-breakpoint
ALTER TABLE `documents` ADD `interval_scale` real DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `documents` ADD `mastery_step` integer DEFAULT 6;--> statement-breakpoint
ALTER TABLE `sections` ADD `read_at` integer;--> statement-breakpoint
-- Données d'avant cette version : une partie dont les questions sont déjà planifiées est lue,
-- et son document garde ses rappels (ils tournaient déjà).
UPDATE `sections` SET `read_at` = (SELECT `created_at` FROM `documents` WHERE `documents`.`id` = `sections`.`document_id`)
WHERE EXISTS (
  SELECT 1 FROM `questions` JOIN `review_states` ON `review_states`.`question_id` = `questions`.`id`
  WHERE `questions`.`section_id` = `sections`.`id` AND `review_states`.`step` >= 1
);--> statement-breakpoint
UPDATE `documents` SET `reminders_started_at` = `created_at`
WHERE EXISTS (SELECT 1 FROM `sections` WHERE `sections`.`document_id` = `documents`.`id` AND `sections`.`read_at` IS NOT NULL);--> statement-breakpoint
-- Avant, une partie sans question comptait comme lue : on garde ce comportement.
UPDATE `sections` SET `read_at` = (SELECT `created_at` FROM `documents` WHERE `documents`.`id` = `sections`.`document_id`)
WHERE `read_at` IS NULL AND NOT EXISTS (SELECT 1 FROM `questions` WHERE `questions`.`section_id` = `sections`.`id`);
