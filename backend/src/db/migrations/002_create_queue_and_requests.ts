import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("service_requests", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table.text("request_code").notNullable().unique();
    table
      .uuid("office_id")
      .notNullable()
      .references("id")
      .inTable("offices")
      .onDelete("RESTRICT");
    table
      .uuid("service_id")
      .notNullable()
      .references("id")
      .inTable("services")
      .onDelete("RESTRICT");
    table
      .uuid("pickup_service_id")
      .nullable()
      .references("id")
      .inTable("services")
      .onDelete("SET NULL");
    table.text("applicant_name").notNullable();
    table.text("phone_hash").notNullable();
    table.specificType("phone_last4", "char(4)").notNullable();
    table.text("access_hash").notNullable();
    table.boolean("docs_confirmed").notNullable();
    table
      .jsonb("confirmed_docs")
      .notNullable()
      .defaultTo(knex.raw("'[]'::jsonb"));
    table.text("status").notNullable().defaultTo("PENDING");
    table.text("rejection_reason").nullable();
    table.uuid("biometric_token_id").nullable();
    table.uuid("pickup_token_id").nullable();
    table.uuid("active_token_id").nullable();
    table.jsonb("preparing_summary").nullable();
    table.text("reviewed_by").nullable();
    table.timestamp("reviewed_at", { useTz: true }).nullable();
    table.timestamp("preparing_started_at", { useTz: true }).nullable();
    table.timestamp("ready_for_pickup_at", { useTz: true }).nullable();
    table.text("completed_by").nullable();
    table.timestamp("completed_at", { useTz: true }).nullable();
    table
      .timestamp("created_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
    table
      .timestamp("updated_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());

    table.check(
      "?? IN ('PENDING', 'APPROVED', 'REJECTED', 'PREPARING', 'READY_FOR_PICKUP', 'COMPLETED')",
      ["status"],
      "chk_service_requests_status",
    );
  });

  await knex.schema.createTable("queue_tokens", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("office_id")
      .notNullable()
      .references("id")
      .inTable("offices")
      .onDelete("RESTRICT");
    table
      .uuid("service_id")
      .notNullable()
      .references("id")
      .inTable("services")
      .onDelete("RESTRICT");
    table
      .uuid("request_id")
      .nullable()
      .references("id")
      .inTable("service_requests")
      .onDelete("SET NULL");
    table.text("visit_phase").nullable();
    table.date("service_date").notNullable();
    table.integer("sequence_num").notNullable();
    table.text("token_code").notNullable();
    table
      .uuid("booth_id")
      .nullable()
      .references("id")
      .inTable("booths")
      .onDelete("SET NULL");
    table.text("status").notNullable().defaultTo("WAITING");
    table.text("applicant_name").notNullable();
    table.text("phone_hash").notNullable();
    table.specificType("phone_last4", "char(4)").notNullable();
    table.text("access_hash").notNullable();
    table.boolean("docs_confirmed").notNullable().defaultTo(true);
    table.integer("recall_count").notNullable().defaultTo(0);
    table.integer("rescheduled_count").notNullable().defaultTo(0);
    table
      .timestamp("joined_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
    table.timestamp("called_at", { useTz: true }).nullable();
    table.timestamp("started_at", { useTz: true }).nullable();
    table.timestamp("completed_at", { useTz: true }).nullable();

    table.check(
      "?? IS NULL OR ?? IN ('BIOMETRIC', 'PICKUP')",
      ["visit_phase", "visit_phase"],
      "chk_queue_tokens_visit_phase",
    );
    table.check("?? >= 1", ["sequence_num"], "chk_queue_tokens_seq_min");
    table.check(
      "?? IN ('WAITING', 'CALLED', 'RECALLED', 'IN_SERVICE', 'COMPLETED', 'NO_SHOW', 'DEFERRED_DOCS', 'CANCELLED', 'EXPIRED')",
      ["status"],
      "chk_queue_tokens_status",
    );
    table.check(
      "?? >= 0",
      ["recall_count"],
      "chk_queue_tokens_recall_nonneg",
    );
    table.check(
      "?? >= 0",
      ["rescheduled_count"],
      "chk_queue_tokens_rescheduled_nonneg",
    );
  });

  // Wire circular FK references from service_requests back to queue_tokens
  await knex.schema.alterTable("service_requests", (table) => {
    table
      .foreign("biometric_token_id", "fk_service_requests_biometric_token")
      .references("id")
      .inTable("queue_tokens")
      .onDelete("SET NULL");
    table
      .foreign("pickup_token_id", "fk_service_requests_pickup_token")
      .references("id")
      .inTable("queue_tokens")
      .onDelete("SET NULL");
    table
      .foreign("active_token_id", "fk_service_requests_active_token")
      .references("id")
      .inTable("queue_tokens")
      .onDelete("SET NULL");
  });

  await knex.schema.createTable("daily_counters", (table) => {
    table
      .uuid("service_id")
      .notNullable()
      .references("id")
      .inTable("services")
      .onDelete("CASCADE");
    table.date("service_date").notNullable();
    table.integer("last_seq").notNullable().defaultTo(0);

    table.primary(["service_id", "service_date"], {
      constraintName: "pk_daily_counters",
    });
    table.check("?? >= 0", ["last_seq"], "chk_daily_counters_last_seq_nonneg");
  });

  await knex.schema.createTable("citizen_notifications", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("request_id")
      .notNullable()
      .references("id")
      .inTable("service_requests")
      .onDelete("CASCADE");
    table.text("stage").notNullable();
    table.text("visit_phase").notNullable();
    table.text("title").notNullable();
    table.text("message").notNullable();
    table.text("token_code").nullable();
    table.integer("booth_number").nullable();
    table
      .timestamp("created_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());

    table.check(
      "?? IN ('READY', 'COME_ON')",
      ["stage"],
      "chk_citizen_notifications_stage",
    );
    table.check(
      "?? IN ('BIOMETRIC', 'PICKUP')",
      ["visit_phase"],
      "chk_citizen_notifications_visit_phase",
    );
  });

  await knex.schema.createTable("service_request_audits", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("request_id")
      .notNullable()
      .references("id")
      .inTable("service_requests")
      .onDelete("CASCADE");
    table
      .timestamp("at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
    table.text("from_status").nullable();
    table.text("to_status").notNullable();
    table.text("actor_name").notNullable();
    table.text("actor_role").notNullable();
    table.text("note").nullable();

    table.check(
      "?? IS NULL OR ?? IN ('PENDING', 'APPROVED', 'REJECTED', 'PREPARING', 'READY_FOR_PICKUP', 'COMPLETED')",
      ["from_status", "from_status"],
      "chk_sr_audits_from_status",
    );
    table.check(
      "?? IN ('PENDING', 'APPROVED', 'REJECTED', 'PREPARING', 'READY_FOR_PICKUP', 'COMPLETED')",
      ["to_status"],
      "chk_sr_audits_to_status",
    );
    table.check(
      "?? IN ('SUPER_ADMIN', 'OFFICE_MANAGER', 'SUPERVISOR', 'BOOTH_OFFICER', 'CITIZEN', 'AUTOMATION')",
      ["actor_role"],
      "chk_sr_audits_actor_role",
    );
  });

  await knex.schema.createTable("queue_events", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("office_id")
      .notNullable()
      .references("id")
      .inTable("offices")
      .onDelete("CASCADE");
    table
      .timestamp("at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
    table.text("type").notNullable();
    table.text("actor").notNullable();
    table
      .uuid("service_id")
      .nullable()
      .references("id")
      .inTable("services")
      .onDelete("SET NULL");
    table.text("token_code").nullable();
    table.integer("booth_number").nullable();

    table.check(
      "?? IN ('AUTOMATION', 'SUPERVISOR', 'STAFF', 'CITIZEN')",
      ["actor"],
      "chk_queue_events_actor",
    );
  });

  await knex.schema.createTable("idempotency_keys", (table) => {
    table.text("key").primary();
    table.text("actor_id").notNullable();
    table.text("endpoint").notNullable();
    table.integer("status_code").notNullable();
    table.jsonb("response_body").notNullable();
    table
      .timestamp("created_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
  });

  // Mandatory partial & unique queue integrity indexes
  await knex.raw(`
    CREATE UNIQUE INDEX ux_queue_seq  ON queue_tokens (service_id, service_date, sequence_num);
    CREATE UNIQUE INDEX ux_token_code ON queue_tokens (service_id, service_date, token_code);
    CREATE UNIQUE INDEX ux_one_active ON queue_tokens (service_id, service_date, phone_hash)
      WHERE status IN ('WAITING', 'CALLED', 'RECALLED', 'IN_SERVICE');
    CREATE UNIQUE INDEX ux_one_called ON queue_tokens (booth_id)
      WHERE status IN ('CALLED', 'RECALLED', 'IN_SERVICE');
  `);

  // Supporting lookup indexes
  await knex.raw(`
    CREATE INDEX ix_queue_tokens_office_date_status
      ON queue_tokens (office_id, service_date, status);
    CREATE INDEX ix_queue_tokens_service_date_status_seq
      ON queue_tokens (service_id, service_date, status, sequence_num);
    CREATE INDEX ix_queue_tokens_request_id
      ON queue_tokens (request_id) WHERE request_id IS NOT NULL;
    CREATE INDEX ix_service_requests_office_status_created
      ON service_requests (office_id, status, created_at DESC);
    CREATE INDEX ix_citizen_notifications_request_created
      ON citizen_notifications (request_id, created_at DESC);
    CREATE INDEX ix_service_request_audits_request_at
      ON service_request_audits (request_id, at DESC);
    CREATE INDEX ix_queue_events_office_at
      ON queue_events (office_id, at DESC);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("idempotency_keys");
  await knex.schema.dropTableIfExists("queue_events");
  await knex.schema.dropTableIfExists("service_request_audits");
  await knex.schema.dropTableIfExists("citizen_notifications");
  await knex.schema.dropTableIfExists("daily_counters");

  const hasServiceRequests = await knex.schema.hasTable("service_requests");
  if (hasServiceRequests) {
    await knex.schema.alterTable("service_requests", (table) => {
      table.dropForeign(["biometric_token_id"], "fk_service_requests_biometric_token");
      table.dropForeign(["pickup_token_id"], "fk_service_requests_pickup_token");
      table.dropForeign(["active_token_id"], "fk_service_requests_active_token");
    });
  }

  await knex.schema.dropTableIfExists("queue_tokens");
  await knex.schema.dropTableIfExists("service_requests");
}
