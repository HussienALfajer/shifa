CREATE TABLE "queue_call_result" (
	"tenant_id" uuid,
	"id" uuid DEFAULT gen_random_uuid(),
	"call_id" uuid NOT NULL,
	"screen_id" uuid,
	"result" text NOT NULL,
	"reason" text,
	"at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "queue_call_result_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "queue_call_result_call_screen_key" UNIQUE NULLS NOT DISTINCT("tenant_id","call_id","screen_id"),
	CONSTRAINT "queue_call_result_result_check" CHECK ("result" in ('voice', 'partial', 'chime', 'silent', 'missed')),
	CONSTRAINT "queue_call_result_reason_check" CHECK ("reason" is null or "reason" in ('blocked', 'quiet', 'muted', 'show_only', 'clip_missing', 'clip_stopped', 'undone', 'late', 'voice_off'))
);
--> statement-breakpoint
CREATE TABLE "queue_voice" (
	"tenant_id" uuid,
	"branch_id" uuid,
	"enabled" boolean NOT NULL,
	"times" smallint NOT NULL,
	"volume" smallint NOT NULL,
	"periods" jsonb NOT NULL,
	"saved_by" uuid NOT NULL,
	"saved_at" timestamp with time zone NOT NULL,
	"muted_until" timestamp with time zone,
	"muted_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "queue_voice_pkey" PRIMARY KEY("tenant_id","branch_id"),
	CONSTRAINT "queue_voice_times_check" CHECK ("times" in (1, 2)),
	CONSTRAINT "queue_voice_volume_check" CHECK ("volume" between 10 and 100 and "volume" % 10 = 0),
	CONSTRAINT "queue_voice_periods_check" CHECK (case when jsonb_typeof("periods") = 'array'
        then jsonb_array_length("periods") <= 4 else false end),
	CONSTRAINT "queue_voice_muted_check" CHECK (("muted_until" is null) = ("muted_by" is null))
);
--> statement-breakpoint
CREATE TABLE "queue_voice_room" (
	"tenant_id" uuid,
	"room_id" uuid,
	"phrase_key" text,
	"room_name" text NOT NULL,
	"set_by" uuid NOT NULL,
	"set_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "queue_voice_room_pkey" PRIMARY KEY("tenant_id","room_id"),
	CONSTRAINT "queue_voice_room_phrase_key_check" CHECK ("phrase_key" is null or "phrase_key" ~ '^d[.][a-z]+[.][a-z0-9_-]+$')
);
--> statement-breakpoint
CREATE TABLE "queue_voice_screen" (
	"tenant_id" uuid,
	"id" uuid DEFAULT gen_random_uuid(),
	"branch_id" uuid NOT NULL,
	"screen_id" uuid,
	"speaks" boolean,
	"speaks_since" timestamp with time zone,
	"correction" smallint DEFAULT 0 NOT NULL,
	"sound" text,
	"percent" smallint,
	"pack_version" text,
	"sound_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "queue_voice_screen_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "queue_voice_screen_branch_screen_key" UNIQUE NULLS NOT DISTINCT("tenant_id","branch_id","screen_id"),
	CONSTRAINT "queue_voice_screen_correction_check" CHECK ("correction" between -50 and 50 and "correction" % 10 = 0),
	CONSTRAINT "queue_voice_screen_sound_check" CHECK (("sound" is null) = ("sound_at" is null)
        and ("sound" is null or "sound" in ('on', 'blocked', 'downloading', 'quiet', 'muted', 'show_only', 'off'))),
	CONSTRAINT "queue_voice_screen_percent_check" CHECK ("percent" is null or "percent" between 0 and 100),
	CONSTRAINT "queue_voice_screen_pack_version_check" CHECK ("pack_version" is null or "pack_version" ~ '^20[0-9]{2}[.][1-9][0-9]{0,2}$')
);
--> statement-breakpoint
ALTER TABLE "queue_call" ADD COLUMN "voice" text;--> statement-breakpoint
ALTER TABLE "queue_call_result" ADD CONSTRAINT "queue_call_result_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "queue_call_result" ADD CONSTRAINT "queue_call_result_call_fk" FOREIGN KEY ("tenant_id","call_id") REFERENCES "queue_call"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_call_result" ADD CONSTRAINT "queue_call_result_screen_fk" FOREIGN KEY ("tenant_id","screen_id") REFERENCES "queue_screen"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_voice" ADD CONSTRAINT "queue_voice_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "queue_voice" ADD CONSTRAINT "queue_voice_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_voice_room" ADD CONSTRAINT "queue_voice_room_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "queue_voice_room" ADD CONSTRAINT "queue_voice_room_room_fk" FOREIGN KEY ("tenant_id","room_id") REFERENCES "room"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_voice_screen" ADD CONSTRAINT "queue_voice_screen_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "queue_voice_screen" ADD CONSTRAINT "queue_voice_screen_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_voice_screen" ADD CONSTRAINT "queue_voice_screen_screen_fk" FOREIGN KEY ("tenant_id","screen_id") REFERENCES "queue_screen"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_call" ADD CONSTRAINT "queue_call_voice_check" CHECK ("voice" is null or "voice" in ('due', 'none', 'late'));