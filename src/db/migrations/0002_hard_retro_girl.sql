CREATE TABLE `livekit_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`test_run_id` text,
	`scenario_id` text,
	`agent_id` text,
	`room_name` text NOT NULL,
	`room_sid` text,
	`status` text DEFAULT 'pending' NOT NULL,
	`agent_connection_url` text,
	`agent_token` text,
	`caller_agent_process_id` text,
	`live_transcript` text DEFAULT '[]',
	`turn_count` integer DEFAULT 0 NOT NULL,
	`duration_ms` integer,
	`conversation_id` text,
	`error_message` text,
	`started_at` integer,
	`ended_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`test_run_id`) REFERENCES `test_runs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`scenario_id`) REFERENCES `scenarios`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`agent_id`) REFERENCES `agents`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `livekit_sessions_test_run_id_idx` ON `livekit_sessions` (`test_run_id`);--> statement-breakpoint
CREATE INDEX `livekit_sessions_status_idx` ON `livekit_sessions` (`status`);--> statement-breakpoint
CREATE INDEX `livekit_sessions_room_name_idx` ON `livekit_sessions` (`room_name`);--> statement-breakpoint
CREATE INDEX `livekit_sessions_conversation_id_idx` ON `livekit_sessions` (`conversation_id`);--> statement-breakpoint
ALTER TABLE `agents` ADD `pass_threshold` real DEFAULT 6;--> statement-breakpoint
ALTER TABLE `conversations` ADD `agent_id` text REFERENCES agents(id);--> statement-breakpoint
ALTER TABLE `conversations` ADD `livekit_session_id` text;--> statement-breakpoint
ALTER TABLE `conversations` ADD `metadata` text;--> statement-breakpoint
CREATE INDEX `conversations_test_run_id_idx` ON `conversations` (`test_run_id`);--> statement-breakpoint
CREATE INDEX `conversations_source_idx` ON `conversations` (`source`);--> statement-breakpoint
CREATE INDEX `conversations_agent_id_idx` ON `conversations` (`agent_id`);--> statement-breakpoint
CREATE INDEX `conversations_audio_upload_id_idx` ON `conversations` (`audio_upload_id`);--> statement-breakpoint
CREATE INDEX `conversations_livekit_session_id_idx` ON `conversations` (`livekit_session_id`);--> statement-breakpoint
CREATE INDEX `conversations_created_at_idx` ON `conversations` (`created_at`);--> statement-breakpoint
ALTER TABLE `evaluations` ADD `cost_cents` real DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `evaluations` ADD `tokens_used` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX `evaluations_conversation_id_idx` ON `evaluations` (`conversation_id`);--> statement-breakpoint
CREATE INDEX `evaluations_test_run_id_idx` ON `evaluations` (`test_run_id`);--> statement-breakpoint
ALTER TABLE `test_runs` ADD `mode` text DEFAULT 'simulation' NOT NULL;--> statement-breakpoint
ALTER TABLE `test_runs` ADD `system_prompt_snapshot` text;--> statement-breakpoint
ALTER TABLE `test_runs` ADD `score_std_dev` real;--> statement-breakpoint
ALTER TABLE `test_runs` ADD `conversation_scores` text;--> statement-breakpoint
CREATE INDEX `test_runs_agent_id_idx` ON `test_runs` (`agent_id`);--> statement-breakpoint
CREATE INDEX `test_runs_status_idx` ON `test_runs` (`status`);--> statement-breakpoint
CREATE INDEX `test_runs_created_at_idx` ON `test_runs` (`created_at`);--> statement-breakpoint
CREATE INDEX `evaluation_scores_evaluation_id_idx` ON `evaluation_scores` (`evaluation_id`);--> statement-breakpoint
CREATE INDEX `experiment_runs_experiment_id_idx` ON `experiment_runs` (`experiment_id`);--> statement-breakpoint
CREATE INDEX `test_run_scenarios_test_run_id_idx` ON `test_run_scenarios` (`test_run_id`);