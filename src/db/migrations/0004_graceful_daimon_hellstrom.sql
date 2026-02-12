CREATE TABLE `voice_telemetry` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`turn_telemetry` text DEFAULT '[]',
	`session_telemetry` text DEFAULT 'null',
	`voila_score` text DEFAULT 'null',
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `livekit_sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `voice_telemetry_session_idx` ON `voice_telemetry` (`session_id`);--> statement-breakpoint
ALTER TABLE `livekit_sessions` ADD `recording_url` text;