ALTER TABLE `livekit_sessions` ADD `dispatched_agent_name` text;--> statement-breakpoint
ALTER TABLE `livekit_sessions` ADD `dispatch_id` text;--> statement-breakpoint
ALTER TABLE `livekit_sessions` ADD `dispatch_error` text;--> statement-breakpoint
ALTER TABLE `livekit_sessions` ADD `caller_agent_spawned` integer;--> statement-breakpoint
ALTER TABLE `livekit_sessions` ADD `caller_agent_error` text;--> statement-breakpoint
ALTER TABLE `livekit_sessions` ADD `egress_ids` text DEFAULT '[]';--> statement-breakpoint
ALTER TABLE `test_runs` ADD `livekit_agent_name` text;