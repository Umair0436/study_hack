ENV["RAILS_ENV"] ||= "test"
require_relative "../config/environment"
require "rails/test_help"
require_relative "support_pdf"
require_relative "test_helpers/session_test_helper"
require_relative "test_helpers/rate_limit_test_helper"

# Build the frontend once, before tests split into parallel processes.
# Otherwise each process starts its own Vite build and all but one fail.
ViteRuby.commands.build || abort("The Vite build for tests failed. Run `bin/vite build --mode=test` to see why.")

module ActiveSupport
  class TestCase
    # Run tests in parallel with specified workers
    parallelize(workers: :number_of_processors)

    # Setup all fixtures in test/fixtures/*.yml for all tests in alphabetical order.
    fixtures :all

    # Add more helper methods to be used by all tests here...
  end
end

ActiveSupport.on_load(:action_dispatch_integration_test) do
  # The props Inertia put in the last page that was rendered.
  def page_props
    JSON.parse(response.body[%r{<script data-page="app" type="application/json">(.*?)</script>}m, 1])["props"]
  end
end
