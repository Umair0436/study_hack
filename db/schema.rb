# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `bin/rails
# db:schema:load`. When creating a new database, `bin/rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema[8.1].define(version: 2026_12_23_130000) do
  # These are extensions that must be enabled in order to support this database
  enable_extension "pg_catalog.plpgsql"

  create_table "active_storage_attachments", force: :cascade do |t|
    t.string "name", null: false
    t.string "record_type", null: false
    t.bigint "record_id", null: false
    t.bigint "blob_id", null: false
    t.datetime "created_at", null: false
    t.index ["blob_id"], name: "index_active_storage_attachments_on_blob_id"
    t.index ["record_type", "record_id", "name", "blob_id"], name: "index_active_storage_attachments_uniqueness", unique: true
  end

  create_table "active_storage_blobs", force: :cascade do |t|
    t.string "key", null: false
    t.string "filename", null: false
    t.string "content_type"
    t.text "metadata"
    t.string "service_name", null: false
    t.bigint "byte_size", null: false
    t.string "checksum"
    t.datetime "created_at", null: false
    t.index ["key"], name: "index_active_storage_blobs_on_key", unique: true
  end

  create_table "active_storage_variant_records", force: :cascade do |t|
    t.bigint "blob_id", null: false
    t.string "variation_digest", null: false
    t.index ["blob_id", "variation_digest"], name: "index_active_storage_variant_records_uniqueness", unique: true
  end

  create_table "cards", force: :cascade do |t|
    t.bigint "deck_id", null: false
    t.text "question", null: false
    t.text "answer", null: false
    t.integer "position", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.boolean "known", default: false, null: false
    t.datetime "last_studied_at"
    t.float "ease", default: 2.5, null: false
    t.integer "interval_days", default: 0, null: false
    t.integer "reps", default: 0, null: false
    t.integer "lapses", default: 0, null: false
    t.date "due_on"
    t.date "counted_on"
    t.index ["deck_id"], name: "index_cards_on_deck_id"
  end

  create_table "decks", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "title", null: false
    t.string "status", default: "processing", null: false
    t.integer "page_count"
    t.text "source_text"
    t.string "error_message"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.date "exam_on"
    t.integer "page_from"
    t.integer "page_to"
    t.integer "card_count"
    t.boolean "pasted", default: false, null: false
    t.datetime "adding_cards_since"
    t.index ["user_id"], name: "index_decks_on_user_id"
  end

  create_table "pending_signups", force: :cascade do |t|
    t.string "email_address", null: false
    t.string "name", null: false
    t.string "password_digest", null: false
    t.string "theme", default: "system", null: false
    t.string "code_digest", null: false
    t.integer "attempts", default: 0, null: false
    t.datetime "expires_at", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["email_address"], name: "index_pending_signups_on_email_address", unique: true
  end

  create_table "sessions", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "ip_address"
    t.string "user_agent"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["user_id"], name: "index_sessions_on_user_id"
  end

  create_table "study_days", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.date "day", null: false
    t.integer "cards_count", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["user_id", "day"], name: "index_study_days_on_user_id_and_day", unique: true
    t.index ["user_id"], name: "index_study_days_on_user_id"
  end

  create_table "study_sessions", force: :cascade do |t|
    t.bigint "deck_id", null: false
    t.integer "total", null: false
    t.integer "known_first_try", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["deck_id"], name: "index_study_sessions_on_deck_id"
  end

  create_table "users", force: :cascade do |t|
    t.string "email_address", null: false
    t.string "password_digest", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "name"
    t.string "theme", default: "system", null: false
    t.boolean "daily_reminders", default: true, null: false
    t.date "reminder_sent_on"
    t.integer "daily_goal", default: 20, null: false
    t.string "time_zone", default: "UTC", null: false
    t.integer "sets_made", default: 0, null: false
    t.index ["email_address"], name: "index_users_on_email_address", unique: true
  end

  add_foreign_key "active_storage_attachments", "active_storage_blobs", column: "blob_id"
  add_foreign_key "active_storage_variant_records", "active_storage_blobs", column: "blob_id"
  add_foreign_key "cards", "decks"
  add_foreign_key "decks", "users"
  add_foreign_key "sessions", "users"
  add_foreign_key "study_days", "users", on_delete: :cascade
  add_foreign_key "study_sessions", "decks", on_delete: :cascade
end
