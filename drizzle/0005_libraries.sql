CREATE TABLE "libraries" (
	"guest_id" uuid PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"revision" uuid NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
