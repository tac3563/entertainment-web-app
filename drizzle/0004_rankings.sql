CREATE TABLE "rankings" (
	"room_id" text NOT NULL,
	"member_id" uuid NOT NULL,
	"key" text NOT NULL,
	"rank" integer NOT NULL,
	CONSTRAINT "rankings_member_id_rank_pk" PRIMARY KEY("member_id","rank")
);
--> statement-breakpoint
ALTER TABLE "rankings" ADD CONSTRAINT "rankings_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rankings" ADD CONSTRAINT "rankings_member_id_room_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."room_members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rankings_room" ON "rankings" USING btree ("room_id");