// Generated from the database with drizzle-kit pull, then times switched to Date values.
// Do not edit by hand: change db/schema.sql, add a migration, apply it, and pull again.
import { pgTable, index, foreignKey, uuid, text, check, boolean, uniqueIndex, timestamp, date, numeric, unique, integer, bigint, jsonb, pgView } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"



export const allergies = pgTable("allergies", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	personId: uuid("person_id").notNull(),
	substance: text().notNull(),
	reaction: text(),
}, (table) => [
	index("allergies_person_idx").using("btree", table.personId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.personId],
			foreignColumns: [people.id],
			name: "allergies_person_id_fkey"
		}).onDelete("cascade"),
]);

export const contacts = pgTable("contacts", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	personId: uuid("person_id").notNull(),
	fullName: text("full_name").notNull(),
	relation: text(),
	phone: text(),
	email: text(),
	isPrimary: boolean("is_primary").default(false).notNull(),
}, (table) => [
	index("contacts_person_idx").using("btree", table.personId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.personId],
			foreignColumns: [people.id],
			name: "contacts_person_id_fkey"
		}).onDelete("cascade"),
	check("contacts_check", sql`(phone IS NOT NULL) OR (email IS NOT NULL)`),
]);

export const medicineConsents = pgTable("medicine_consents", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	personId: uuid("person_id").notNull(),
	medicine: text().notNull(),
	allowed: boolean().notNull(),
	schoolYear: text("school_year").notNull(),
	recordedAt: timestamp("recorded_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("medicine_consents_once").using("btree", sql`person_id`, sql`lower(medicine)`, sql`school_year`),
	foreignKey({
			columns: [table.personId],
			foreignColumns: [people.id],
			name: "medicine_consents_person_id_fkey"
		}).onDelete("cascade"),
]);

export const people = pgTable("people", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	kind: text().notNull(),
	fullName: text("full_name").notNull(),
	sex: text(),
	dateOfBirth: date("date_of_birth"),
	className: text("class_name"),
	bloodGroup: text("blood_group"),
	genotype: text(),
	conditions: text(),
	surgeries: text(),
	dietaryNeeds: text("dietary_needs"),
	vaccines: text().array(),
	allergyStatus: text("allergy_status").default('not_recorded').notNull(),
	active: boolean().default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	prescriptions: text(),
	mobilityNeeds: text("mobility_needs"),
	menstruation: text(),
	allergyNotes: text("allergy_notes"),
	parentFormAt: timestamp("parent_form_at", { withTimezone: true, mode: 'date' }),
	agreementsAccepted: boolean("agreements_accepted"),
	notebookNumber: text("notebook_number"),
	importBatchId: uuid("import_batch_id"),
}, (table) => [
	index("people_import_batch_idx").using("btree", table.importBatchId.asc().nullsLast().op("uuid_ops")).where(sql`(import_batch_id IS NOT NULL)`),
	index("people_name_idx").using("btree", sql`lower(full_name)`),
	foreignKey({
			columns: [table.importBatchId],
			foreignColumns: [importBatches.id],
			name: "people_import_batch_id_fkey"
		}),
	check("people_kind_check", sql`kind = ANY (ARRAY['pupil'::text, 'staff'::text])`),
	check("people_sex_check", sql`sex = ANY (ARRAY['F'::text, 'M'::text])`),
	check("people_allergy_status_check", sql`allergy_status = ANY (ARRAY['not_recorded'::text, 'none'::text, 'listed'::text])`),
	check("people_menstruation_check", sql`menstruation = ANY (ARRAY['yes'::text, 'no'::text, 'not_applicable'::text])`),
	check("people_blood_group_check", sql`blood_group = ANY (ARRAY['A+'::text, 'A-'::text, 'B+'::text, 'B-'::text, 'AB+'::text, 'AB-'::text, 'O+'::text, 'O-'::text, 'unknown'::text])`),
]);

export const visits = pgTable("visits", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	personId: uuid("person_id").notNull(),
	occurredAt: timestamp("occurred_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	complaint: text().notNull(),
	description: text(),
	cause: text(),
	place: text(),
	temperatureC: numeric("temperature_c", { precision: 3, scale:  1 }),
	firstAid: text("first_aid"),
	followUp: text("follow_up"),
	parentInformedAt: timestamp("parent_informed_at", { withTimezone: true, mode: 'date' }),
	checkBackChoice: text("check_back_choice").default('not_chosen').notNull(),
	status: text().default('open').notNull(),
	closedAt: timestamp("closed_at", { withTimezone: true, mode: 'date' }),
	enteredBy: uuid("entered_by").notNull(),
	entryMethod: text("entry_method").default('typed').notNull(),
	removedAt: timestamp("removed_at", { withTimezone: true, mode: 'date' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
}, (table) => [
	index("visits_person_idx").using("btree", table.personId.asc().nullsLast().op("timestamptz_ops"), table.occurredAt.desc().nullsFirst().op("timestamptz_ops")),
	index("visits_time_idx").using("btree", table.occurredAt.asc().nullsLast().op("timestamptz_ops")),
	foreignKey({
			columns: [table.personId],
			foreignColumns: [people.id],
			name: "visits_person_id_fkey"
		}),
	foreignKey({
			columns: [table.enteredBy],
			foreignColumns: [appUsers.id],
			name: "visits_entered_by_fkey"
		}),
	check("visits_temperature_c_check", sql`(temperature_c >= (30)::numeric) AND (temperature_c <= (45)::numeric)`),
	check("visits_check_back_choice_check", sql`check_back_choice = ANY (ARRAY['not_chosen'::text, 'set'::text, 'not_needed'::text])`),
	check("visits_status_check", sql`status = ANY (ARRAY['open'::text, 'closed'::text])`),
	check("visits_entry_method_check", sql`entry_method = ANY (ARRAY['typed'::text, 'voice'::text])`),
	check("visits_check", sql`(status = 'closed'::text) = (closed_at IS NOT NULL)`),
]);

export const appUsers = pgTable("app_users", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	authUserId: text("auth_user_id").notNull(),
	fullName: text("full_name").notNull(),
	role: text().notNull(),
	pinHash: text("pin_hash"),
	active: boolean().default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.authUserId],
			foreignColumns: [authUsers.id],
			name: "app_users_auth_user_fk"
		}),
	unique("app_users_auth_user_id_key").on(table.authUserId),
	check("app_users_role_check", sql`role = ANY (ARRAY['nurse'::text, 'head'::text])`),
]);

export const visitUpdates = pgTable("visit_updates", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	visitId: uuid("visit_id").notNull(),
	happenedAt: timestamp("happened_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	note: text().notNull(),
	enteredBy: uuid("entered_by").notNull(),
	removedAt: timestamp("removed_at", { withTimezone: true, mode: 'date' }),
}, (table) => [
	index("visit_updates_visit_idx").using("btree", table.visitId.asc().nullsLast().op("timestamptz_ops"), table.happenedAt.asc().nullsLast().op("timestamptz_ops")),
	foreignKey({
			columns: [table.visitId],
			foreignColumns: [visits.id],
			name: "visit_updates_visit_id_fkey"
		}),
	foreignKey({
			columns: [table.enteredBy],
			foreignColumns: [appUsers.id],
			name: "visit_updates_entered_by_fkey"
		}),
]);

export const medicinesGiven = pgTable("medicines_given", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	visitId: uuid("visit_id").notNull(),
	medicine: text().notNull(),
	dose: text().notNull(),
	givenAt: timestamp("given_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	givenBy: uuid("given_by").notNull(),
	overrideReason: text("override_reason"),
	removedAt: timestamp("removed_at", { withTimezone: true, mode: 'date' }),
}, (table) => [
	index("medicines_given_visit_idx").using("btree", table.visitId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.visitId],
			foreignColumns: [visits.id],
			name: "medicines_given_visit_id_fkey"
		}),
	foreignKey({
			columns: [table.givenBy],
			foreignColumns: [appUsers.id],
			name: "medicines_given_given_by_fkey"
		}),
]);

export const reminders = pgTable("reminders", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	visitId: uuid("visit_id"),
	title: text().notNull(),
	dueAt: timestamp("due_at", { withTimezone: true, mode: 'date' }).notNull(),
	status: text().default('pending').notNull(),
	version: integer().default(1).notNull(),
	timesSent: integer("times_sent").default(0).notNull(),
	queueMessageId: text("queue_message_id"),
	createdBy: uuid("created_by").notNull(),
	finishedAt: timestamp("finished_at", { withTimezone: true, mode: 'date' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
}, (table) => [
	index("reminders_due_idx").using("btree", table.dueAt.asc().nullsLast().op("timestamptz_ops")).where(sql`(status = 'pending'::text)`),
	foreignKey({
			columns: [table.visitId],
			foreignColumns: [visits.id],
			name: "reminders_visit_id_fkey"
		}),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [appUsers.id],
			name: "reminders_created_by_fkey"
		}),
	check("reminders_status_check", sql`status = ANY (ARRAY['pending'::text, 'done'::text, 'cancelled'::text])`),
]);

export const pushDevices = pgTable("push_devices", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userId: uuid("user_id").notNull(),
	endpoint: text().notNull(),
	p256Dh: text().notNull(),
	auth: text().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.userId],
			foreignColumns: [appUsers.id],
			name: "push_devices_user_id_fkey"
		}).onDelete("cascade"),
	unique("push_devices_endpoint_key").on(table.endpoint),
]);

export const auditLog = pgTable("audit_log", {
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity({ name: "audit_log_id_seq", startWith: 1, increment: 1, minValue: 1, maxValue: 9223372036854775807, cache: 1 }),
	tableName: text("table_name").notNull(),
	rowId: uuid("row_id").notNull(),
	action: text().notNull(),
	oldRow: jsonb("old_row"),
	newRow: jsonb("new_row"),
	changedBy: uuid("changed_by"),
	changedAt: timestamp("changed_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
}, (table) => [
	index("audit_log_row_idx").using("btree", table.tableName.asc().nullsLast().op("text_ops"), table.rowId.asc().nullsLast().op("text_ops"), table.changedAt.desc().nullsFirst().op("text_ops")),
]);

export const importBatches = pgTable("import_batches", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	peopleCount: integer("people_count").notNull(),
	createdBy: uuid("created_by").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	undoneAt: timestamp("undone_at", { withTimezone: true, mode: 'date' }),
	undoneBy: uuid("undone_by"),
}, (table) => [
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [appUsers.id],
			name: "import_batches_created_by_fkey"
		}),
	foreignKey({
			columns: [table.undoneBy],
			foreignColumns: [appUsers.id],
			name: "import_batches_undone_by_fkey"
		}),
	check("import_batches_people_count_check", sql`people_count >= 0`),
	check("import_batches_check", sql`(undone_at IS NULL) = (undone_by IS NULL)`),
]);

export const quickChoices = pgTable("quick_choices", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	list: text().notNull(),
	label: text().notNull(),
	sortOrder: integer("sort_order").default(0).notNull(),
	active: boolean().default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("quick_choices_once").using("btree", sql`list`, sql`lower(label)`),
	check("quick_choices_list_check", sql`list = ANY (ARRAY['complaint'::text, 'place'::text, 'cause'::text, 'first_aid'::text, 'follow_up'::text])`),
	check("quick_choices_label_check", sql`(length(TRIM(BOTH FROM label)) >= 1) AND (length(TRIM(BOTH FROM label)) <= 80)`),
]);

export const authUsers = pgTable("auth_users", {
	id: text().primaryKey().notNull(),
	name: text().notNull(),
	email: text().notNull(),
	emailVerified: boolean("email_verified").default(false).notNull(),
	image: text(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
}, (table) => [
	unique("auth_users_email_key").on(table.email),
]);

export const authSessions = pgTable("auth_sessions", {
	id: text().primaryKey().notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'date' }).notNull(),
	token: text().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	ipAddress: text("ip_address"),
	userAgent: text("user_agent"),
	userId: text("user_id").notNull(),
	lastActiveAt: timestamp("last_active_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	pinFailures: integer("pin_failures").default(0).notNull(),
}, (table) => [
	index("auth_sessions_user_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [authUsers.id],
			name: "auth_sessions_user_id_fkey"
		}).onDelete("cascade"),
	unique("auth_sessions_token_key").on(table.token),
	check("auth_sessions_pin_failures_check", sql`pin_failures >= 0`),
]);

export const authAccounts = pgTable("auth_accounts", {
	id: text().primaryKey().notNull(),
	accountId: text("account_id").notNull(),
	providerId: text("provider_id").notNull(),
	userId: text("user_id").notNull(),
	accessToken: text("access_token"),
	refreshToken: text("refresh_token"),
	idToken: text("id_token"),
	accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true, mode: 'date' }),
	refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true, mode: 'date' }),
	scope: text(),
	password: text(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
}, (table) => [
	index("auth_accounts_user_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [authUsers.id],
			name: "auth_accounts_user_id_fkey"
		}).onDelete("cascade"),
]);

export const authVerifications = pgTable("auth_verifications", {
	id: text().primaryKey().notNull(),
	identifier: text().notNull(),
	value: text().notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'date' }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
}, (table) => [
	index("auth_verifications_identifier_idx").using("btree", table.identifier.asc().nullsLast().op("text_ops")),
]);

export const authRateLimits = pgTable("auth_rate_limits", {
	id: text().primaryKey().notNull(),
	key: text().notNull(),
	count: integer().notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	lastRequest: bigint("last_request", { mode: "number" }).notNull(),
}, (table) => [
	unique("auth_rate_limits_key_key").on(table.key),
]);

export const oneTimeLinks = pgTable("one_time_links", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	kind: text().notNull(),
	tokenHash: text("token_hash").notNull(),
	role: text(),
	userId: uuid("user_id"),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'date' }).notNull(),
	usedAt: timestamp("used_at", { withTimezone: true, mode: 'date' }),
}, (table) => [
	foreignKey({
			columns: [table.userId],
			foreignColumns: [appUsers.id],
			name: "one_time_links_user_id_fkey"
		}),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [appUsers.id],
			name: "one_time_links_created_by_fkey"
		}),
	unique("one_time_links_token_hash_key").on(table.tokenHash),
	check("one_time_links_kind_check", sql`kind = ANY (ARRAY['invite'::text, 'reset'::text])`),
	check("one_time_links_role_check", sql`role = ANY (ARRAY['nurse'::text, 'head'::text])`),
	check("one_time_links_check", sql`((kind = 'invite'::text) AND (role IS NOT NULL) AND (user_id IS NULL)) OR ((kind = 'reset'::text) AND (user_id IS NOT NULL) AND (role IS NULL))`),
]);
export const dailyLog = pgView("daily_log", {	visitId: uuid("visit_id"),
	logDate: date("log_date"),
	logTime: text("log_time"),
	fullName: text("full_name"),
	kind: text(),
	className: text("class_name"),
	sex: text(),
	complaint: text(),
	description: text(),
	cause: text(),
	place: text(),
	firstAid: text("first_aid"),
	medicines: text(),
	followUp: text("follow_up"),
	updates: text(),
	parentInformedAt: timestamp("parent_informed_at", { withTimezone: true, mode: 'date' }),
	status: text(),
	enteredBy: text("entered_by"),
	occurredAt: timestamp("occurred_at", { withTimezone: true, mode: 'date' }),
}).as(sql`SELECT v.id AS visit_id, (v.occurred_at AT TIME ZONE 'Africa/Lagos'::text)::date AS log_date, to_char((v.occurred_at AT TIME ZONE 'Africa/Lagos'::text), 'FMHH12:MI AM'::text) AS log_time, p.full_name, p.kind, p.class_name, p.sex, v.complaint, v.description, v.cause, v.place, v.first_aid, ( SELECT string_agg((m.medicine || ', '::text) || m.dose, ' '::text ORDER BY m.given_at) AS string_agg FROM medicines_given m WHERE m.visit_id = v.id AND m.removed_at IS NULL) AS medicines, v.follow_up, ( SELECT string_agg((to_char((u.happened_at AT TIME ZONE 'Africa/Lagos'::text), 'FMHH12:MI AM'::text) || ' '::text) || u.note, '; '::text ORDER BY u.happened_at) AS string_agg FROM visit_updates u WHERE u.visit_id = v.id AND u.removed_at IS NULL) AS updates, v.parent_informed_at, v.status, s.full_name AS entered_by, v.occurred_at FROM visits v JOIN people p ON p.id = v.person_id JOIN app_users s ON s.id = v.entered_by WHERE v.removed_at IS NULL;`);