CREATE TABLE `audio_uploads` (
	`id` text PRIMARY KEY NOT NULL,
	`file_path` text NOT NULL,
	`file_name` text NOT NULL,
	`file_size` integer NOT NULL,
	`duration_ms` integer,
	`mime_type` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`deepgram_result` text,
	`error_message` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `experiment_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`experiment_id` text NOT NULL,
	`test_run_id` text NOT NULL,
	FOREIGN KEY (`experiment_id`) REFERENCES `experiments`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`test_run_id`) REFERENCES `test_runs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `experiments` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_conversations` (
	`id` text PRIMARY KEY NOT NULL,
	`test_run_id` text,
	`scenario_id` text,
	`audio_upload_id` text,
	`source` text DEFAULT 'simulation' NOT NULL,
	`audio_features` text,
	`status` text DEFAULT 'pending' NOT NULL,
	`turn_count` integer DEFAULT 0 NOT NULL,
	`stop_reason` text,
	`transcript` text DEFAULT '[]',
	`tokens_used` integer DEFAULT 0 NOT NULL,
	`cost_cents` real DEFAULT 0 NOT NULL,
	`duration_ms` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`test_run_id`) REFERENCES `test_runs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`scenario_id`) REFERENCES `scenarios`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`audio_upload_id`) REFERENCES `audio_uploads`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
INSERT INTO `__new_conversations`("id", "test_run_id", "scenario_id", "audio_upload_id", "source", "audio_features", "status", "turn_count", "stop_reason", "transcript", "tokens_used", "cost_cents", "duration_ms", "created_at") SELECT "id", "test_run_id", "scenario_id", "audio_upload_id", "source", "audio_features", "status", "turn_count", "stop_reason", "transcript", "tokens_used", "cost_cents", "duration_ms", "created_at" FROM `conversations`;--> statement-breakpoint
DROP TABLE `conversations`;--> statement-breakpoint
ALTER TABLE `__new_conversations` RENAME TO `conversations`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE TABLE `__new_evaluations` (
	`id` text PRIMARY KEY NOT NULL,
	`conversation_id` text NOT NULL,
	`test_run_id` text,
	`status` text DEFAULT 'pending' NOT NULL,
	`overall_score` real,
	`pass_fail` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`conversation_id`) REFERENCES `conversations`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`test_run_id`) REFERENCES `test_runs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_evaluations`("id", "conversation_id", "test_run_id", "status", "overall_score", "pass_fail", "created_at") SELECT "id", "conversation_id", "test_run_id", "status", "overall_score", "pass_fail", "created_at" FROM `evaluations`;--> statement-breakpoint
DROP TABLE `evaluations`;--> statement-breakpoint
ALTER TABLE `__new_evaluations` RENAME TO `evaluations`;--> statement-breakpoint
ALTER TABLE `metrics` ADD `category` text DEFAULT 'content' NOT NULL;