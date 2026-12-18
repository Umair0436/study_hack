class User < ApplicationRecord
  THEMES = %w[light dark system].freeze

  has_secure_password
  has_many :sessions, dependent: :destroy
  has_many :decks, dependent: :destroy

  normalizes :email_address, with: ->(e) { e.strip.downcase }
  normalizes :name, with: ->(n) { n.strip }

  validates :name, presence: true, length: { maximum: 60 }
  validates :email_address, presence: true, uniqueness: true,
            format: { with: URI::MailTo::EMAIL_REGEXP }
  validates :password, length: { minimum: 8 }, allow_nil: true
  validates :theme, inclusion: { in: THEMES }
end
