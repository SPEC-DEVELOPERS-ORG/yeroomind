import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("offices", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table.text("name").notNullable();
    table.text("code").notNullable().unique();
    table.text("location").notNullable();
    table.text("timezone").notNullable().defaultTo("Africa/Addis_Ababa");
    table.boolean("is_open").notNullable().defaultTo(true);
    table.boolean("is_active").notNullable().defaultTo(true);
    table.jsonb("announcement").nullable();
    table.boolean("auto_call_enabled").notNullable().defaultTo(false);
    table.integer("response_timeout_seconds").notNullable().defaultTo(180);
    table.integer("recall_limit").notNullable().defaultTo(2);
    table
      .timestamp("created_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());

    table.check("?? = UPPER(??)", ["code", "code"], "chk_offices_code_upper");
    table.check(
      "?? > 0",
      ["response_timeout_seconds"],
      "chk_offices_response_timeout_pos",
    );
    table.check("?? >= 0", ["recall_limit"], "chk_offices_recall_limit_nonneg");
  });

  await knex.schema.createTable("staff_users", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("office_id")
      .nullable()
      .references("id")
      .inTable("offices")
      .onDelete("RESTRICT");
    table.text("full_name").notNullable();
    table.text("email").notNullable().unique();
    table.text("password_hash").notNullable();
    table.text("role").notNullable();
    table.boolean("is_active").notNullable().defaultTo(true);
    table
      .timestamp("created_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());

    table.check(
      "?? = LOWER(??)",
      ["email", "email"],
      "chk_staff_users_email_lower",
    );
    table.check(
      "?? IN ('SUPER_ADMIN', 'OFFICE_MANAGER', 'SUPERVISOR', 'BOOTH_OFFICER')",
      ["role"],
      "chk_staff_users_role",
    );
  });

  await knex.schema.createTable("services", (table) => {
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
    table.text("name").notNullable();
    table.text("prefix").notNullable();
    table.integer("daily_cap").notNullable().defaultTo(200);
    table.integer("default_duration_mins").notNullable().defaultTo(8);
    table
      .jsonb("required_docs")
      .notNullable()
      .defaultTo(knex.raw("'[]'::jsonb"));
    table.text("status").notNullable().defaultTo("OPEN");
    table
      .timestamp("created_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());

    table.unique(["office_id", "prefix"], {
      indexName: "ux_services_office_prefix",
    });
    table.check(
      "?? = UPPER(??) AND char_length(??) BETWEEN 2 AND 6",
      ["prefix", "prefix", "prefix"],
      "chk_services_prefix_format",
    );
    table.check("?? > 0", ["daily_cap"], "chk_services_daily_cap_pos");
    table.check(
      "?? > 0",
      ["default_duration_mins"],
      "chk_services_duration_pos",
    );
    table.check(
      "?? IN ('OPEN', 'PAUSED', 'CLOSED')",
      ["status"],
      "chk_services_status",
    );
  });

  await knex.schema.createTable("booths", (table) => {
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
      .uuid("service_id")
      .notNullable()
      .references("id")
      .inTable("services")
      .onDelete("RESTRICT");
    table.integer("booth_number").notNullable();
    table.text("label").nullable();
    table
      .uuid("assigned_officer_id")
      .nullable()
      .references("id")
      .inTable("staff_users")
      .onDelete("SET NULL");
    table.text("status").notNullable().defaultTo("ACTIVE");
    table
      .timestamp("created_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());

    table.unique(["office_id", "booth_number"], {
      indexName: "ux_booths_office_number",
    });
    table.check("?? >= 1", ["booth_number"], "chk_booths_number_min");
    table.check(
      "?? IN ('ACTIVE', 'PAUSED', 'CLOSED')",
      ["status"],
      "chk_booths_status",
    );
  });

  await knex.schema.alterTable("staff_users", (table) => {
    table.index(["office_id"], "ix_staff_users_office_id");
  });
  await knex.schema.alterTable("services", (table) => {
    table.index(["office_id"], "ix_services_office_id");
  });
  await knex.schema.alterTable("booths", (table) => {
    table.index(["service_id"], "ix_booths_service_id");
    table.index(["assigned_officer_id"], "ix_booths_assigned_officer_id");
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("booths");
  await knex.schema.dropTableIfExists("services");
  await knex.schema.dropTableIfExists("staff_users");
  await knex.schema.dropTableIfExists("offices");
}
