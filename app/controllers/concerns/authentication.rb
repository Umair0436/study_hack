module Authentication
  extend ActiveSupport::Concern

  included do
    before_action :require_authentication
    helper_method :authenticated?
  end

  class_methods do
    def allow_unauthenticated_access(**options)
      skip_before_action :require_authentication, **options
    end
  end

  private
    def authenticated?
      resume_session
    end

    def require_authentication
      resume_session || request_authentication
    end

    def resume_session
      Current.session ||= find_session_by_cookie
    end

    def find_session_by_cookie
      session_record = Session.find_by(id: cookies.signed[:session_id]) if cookies.signed[:session_id]
      return if session_record.nil?

      unless session_record.expired?
        session_record.used
        return session_record
      end

      session_record.destroy
      cookies.delete(:session_id)
      flash[:alert] = "You were logged out because you were away for 2 hours. Please log in again."
      nil
    end

    def request_authentication
      # A page that saves something in the background can't show the log-in page. It has to know nothing was saved.
      return head :unauthorized if request.format.json?

      # After logging in, they go back to the page they were on. The address a button sends to isn't a page.
      session[:return_to_after_authenticating] = request.get? || request.head? ? request.url : url_from(request.referer)
      redirect_to new_session_path
    end

    def after_authentication_url
      session.delete(:return_to_after_authenticating) || root_url
    end

    def start_new_session_for(user)
      user.sessions.create!(user_agent: request.user_agent, ip_address: request.remote_ip).tap do |session|
        Current.session = session
        cookies.signed.permanent[:session_id] = { value: session.id, httponly: true, same_site: :lax }
      end
    end

    def terminate_session
      Current.session.destroy
      cookies.delete(:session_id)
    end
end
