class Card < ApplicationRecord
  belongs_to :deck

  validates :question, :answer, presence: true

  default_scope { order(:position) }
end
