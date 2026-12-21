require "test_helper"

class CardTextImporterTest < ActiveSupport::TestCase
  test "splits each line into a question and answer" do
    result = CardTextImporter.parse("Capital of France - Paris\nH2O\tWater\n\n2 + 2 = 4\nSpeed of light: 300,000 km/s")
    assert_equal [
      { question: "Capital of France", answer: "Paris" },
      { question: "H2O", answer: "Water" },
      { question: "2 + 2", answer: "4" },
      { question: "Speed of light", answer: "300,000 km/s" }
    ], result.cards
    assert_equal 0, result.skipped
  end

  test "only the first separator splits, so answers can contain dashes" do
    card = CardTextImporter.parse("Mitosis - cell division - makes two cells").cards.first
    assert_equal "Mitosis", card[:question]
    assert_equal "cell division - makes two cells", card[:answer]
  end

  test "a tab wins over a dash in the question" do
    card = CardTextImporter.parse("Self-esteem - meaning\tHow you value yourself").cards.first
    assert_equal "Self-esteem - meaning", card[:question]
  end

  test "skips lines without a question and an answer" do
    result = CardTextImporter.parse("Just a heading\nQ - \nAtom - Smallest unit")
    assert_equal 1, result.cards.size
    assert_equal 2, result.skipped
  end
end
