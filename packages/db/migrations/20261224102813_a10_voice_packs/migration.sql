CREATE TABLE "voice_clip_audio" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"sha256" text NOT NULL CONSTRAINT "voice_clip_audio_sha256_key" UNIQUE,
	"bytes" bytea NOT NULL,
	CONSTRAINT "voice_clip_audio_sha256_check" CHECK (encode(sha256("bytes"), 'hex') = "sha256"),
	CONSTRAINT "voice_clip_audio_bytes_check" CHECK (octet_length("bytes") between 1 and 65536)
);
--> statement-breakpoint
CREATE TABLE "voice_clip_mark" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"seq" integer NOT NULL,
	"clip_key" text NOT NULL,
	"sha256" text NOT NULL,
	"pack_id" uuid NOT NULL,
	"verdict" text NOT NULL,
	"reviewer" text NOT NULL,
	"marked_by" uuid NOT NULL,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "voice_clip_mark_seq_key" UNIQUE("clip_key","sha256","seq"),
	CONSTRAINT "voice_clip_mark_verdict_check" CHECK ("verdict" in ('right', 'wrong')),
	CONSTRAINT "voice_clip_mark_reviewer_check" CHECK (char_length("reviewer") between 1 and 120)
);
--> statement-breakpoint
CREATE TABLE "voice_pack" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"version" text NOT NULL,
	"state" text NOT NULL,
	"engine" text NOT NULL,
	"weights" text NOT NULL,
	"clip_count" integer NOT NULL,
	"bytes" integer NOT NULL,
	"checks" jsonb NOT NULL,
	"uploaded_by" uuid NOT NULL,
	"uploaded_by_name" text NOT NULL,
	"uploaded_at" timestamp with time zone NOT NULL,
	"checked_at" timestamp with time zone,
	CONSTRAINT "voice_pack_version_check" CHECK ("version" ~ '^20[0-9]{2}[.][1-9][0-9]{0,2}$'),
	CONSTRAINT "voice_pack_state_check" CHECK ("state" in ('checking', 'failed', 'checked')),
	CONSTRAINT "voice_pack_checked_check" CHECK (("checked_at" is null) = ("state" = 'checking')),
	CONSTRAINT "voice_pack_checks_check" CHECK (jsonb_typeof("checks") = 'array'),
	CONSTRAINT "voice_pack_failed_check" CHECK ("state" <> 'checked' or jsonb_array_length("checks") = 0)
);
--> statement-breakpoint
CREATE TABLE "voice_pack_clip" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"pack_id" uuid NOT NULL,
	"key" text NOT NULL,
	"sha256" text NOT NULL,
	"ms" integer NOT NULL,
	CONSTRAINT "voice_pack_clip_key_key" UNIQUE("pack_id","key"),
	CONSTRAINT "voice_pack_clip_sound_key" UNIQUE("pack_id","key","sha256"),
	CONSTRAINT "voice_pack_clip_key_check" CHECK ("key" ~ '^[a-z0-9_.]{1,40}$'),
	CONSTRAINT "voice_pack_clip_ms_check" CHECK ("ms" between 1 and 60000)
);
--> statement-breakpoint
CREATE TABLE "voice_pack_release" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"seq" integer NOT NULL CONSTRAINT "voice_pack_release_seq_key" UNIQUE,
	"pack_id" uuid NOT NULL,
	"action" text NOT NULL,
	"released_by" uuid NOT NULL,
	"released_by_name" text NOT NULL,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "voice_pack_release_seq_check" CHECK ("seq" >= 1),
	CONSTRAINT "voice_pack_release_action_check" CHECK ("action" in ('publish', 'restore'))
);
--> statement-breakpoint
CREATE TABLE "voice_pack_upload" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"size" integer NOT NULL,
	"sha256" text NOT NULL,
	"content" bytea DEFAULT '' NOT NULL,
	"created_by" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "voice_pack_upload_size_check" CHECK ("size" between 1 and 20971520),
	CONSTRAINT "voice_pack_upload_content_check" CHECK (octet_length("content") <= "size"),
	CONSTRAINT "voice_pack_upload_sha256_check" CHECK ("sha256" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
CREATE UNIQUE INDEX "voice_pack_version_key" ON "voice_pack" ("version") WHERE "state" <> 'failed';--> statement-breakpoint
CREATE INDEX "voice_pack_clip_sha256_idx" ON "voice_pack_clip" ("sha256");--> statement-breakpoint
CREATE UNIQUE INDEX "voice_pack_release_publish_key" ON "voice_pack_release" ("pack_id") WHERE "action" = 'publish';--> statement-breakpoint
CREATE INDEX "voice_pack_release_pack_id_idx" ON "voice_pack_release" ("pack_id");--> statement-breakpoint
ALTER TABLE "voice_clip_mark" ADD CONSTRAINT "voice_clip_mark_clip_fk" FOREIGN KEY ("pack_id","clip_key","sha256") REFERENCES "voice_pack_clip"("pack_id","key","sha256");--> statement-breakpoint
ALTER TABLE "voice_pack_clip" ADD CONSTRAINT "voice_pack_clip_pack_fk" FOREIGN KEY ("pack_id") REFERENCES "voice_pack"("id");--> statement-breakpoint
ALTER TABLE "voice_pack_clip" ADD CONSTRAINT "voice_pack_clip_audio_fk" FOREIGN KEY ("sha256") REFERENCES "voice_clip_audio"("sha256");--> statement-breakpoint
ALTER TABLE "voice_pack_release" ADD CONSTRAINT "voice_pack_release_pack_fk" FOREIGN KEY ("pack_id") REFERENCES "voice_pack"("id");