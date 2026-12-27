module RateLimitTestHelper
  # The test app has no cache, so rate limits never trigger. Inside the block they count for real.
  def with_rate_limits
    store = ActionController::Base.cache_store
    counter = ActiveSupport::Cache::MemoryStore.new
    store.define_singleton_method(:increment) { |name, amount = 1, **options| counter.increment(name, amount, **options) }
    yield
  ensure
    store.singleton_class.send(:remove_method, :increment)
  end
end

ActiveSupport.on_load(:action_dispatch_integration_test) do
  include RateLimitTestHelper
end
